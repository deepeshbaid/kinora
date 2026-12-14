import { readFileSync } from "node:fs";

// Adapt the pinned vosk-browser 0.0.8 worker (Apache 2.0) at build time.
// Emscripten's generated JS normally builds functions from strings. Keep
// the app's no-eval CSP by using ordinary closures for the same bindings.
export function speechWorker() {
  const source = readFileSync("node_modules/vosk-browser/dist/vosk.js", "utf8");
  const packed = source.split(/['"]/).find((x) => x.length > 1000000);
  let js = Buffer.from(packed, "base64").toString();
  function replace(pattern, to) {
    const next = js.replace(pattern, to);
    if (next === js)
      throw Error("Check pinned Vosk worker bindings: " + pattern);
    js = next;
  }
  replace(
    /function createNamedFunction\(name,body\).*?(?=var emval_free_list)/,
    "function createNamedFunction(name,body){return function(...args){return body.apply(this,args)}}",
  );
  replace(
    /var argsList="";var argsListWired="";.*?(?=function heap32VectorToArray)/,
    "return function(...args){" +
      'if(args.length!==argCount-2)throwBindingError(humanName+" argument count");' +
      "const stack=needsDestructorStack?[]:null;const start=isClassMethodFunc?1:2;" +
      "const types=argTypes.slice(start),wired=types.map((type,i)=>type.toWireType(stack,i+start===1?this:args[i+start-2]));" +
      "const value=cppInvokerFunc(cppTargetFunc,...wired);" +
      "if(stack)runDestructors(stack);else types.forEach((type,i)=>type.destructorFunction?.(wired[i]));" +
      "if(returns)return argTypes[0].fromWireType(value)}}",
  );
  replace(
    /var signatureName=retType.name.*?return __emval_addMethodCaller\(invokerFunction\)}/,
    "return __emval_addMethodCaller(function(handle,name,destructors,pointer){" +
      "const params=types.slice(1),values=params.map(type=>{const value=type.readValueFromPointer(pointer);pointer+=type.argPackAdvance;return value});" +
      "const result=handle[name](...values);params.forEach((type,i)=>type.deleteObject?.(values[i]));" +
      "if(!retType.isVoid)return retType.toWireType(destructors,result)})}",
  );
  if (/new Function\(|new_\(Function/.test(js))
    throw Error("Unexpected dynamic binding");
  // Cache only compressed same-origin packs via the service worker. The
  // uncompressed model and all recognition state live only in this worker.
  replace(/this\.Vosk\.FS\.mount[^;]+;/, "");
  // Pass the archive as a Blob. File-origin workers cannot fetch blob:null URLs.
  replace(
    "this.load(modelUrl)",
    "self.pack=message.archive; this.load(modelUrl)",
  );
  replace(/new URL\(modelUrl, location.href.*?;/, "modelUrl;");
  replace(
    "let response=yield fetch(url);",
    'let response=new Response(self.pack,{headers:{"Content-Length":self.pack.size}});self.pack=null;',
  );
  replace(
    /(const finalResult = recognizer.recognizer.FinalResult\(\);\s*return \{\s*event: )"result"/,
    '$1"finished"',
  );
  replace(
    "this.logger.debug(JSON.stringify(message));",
    "/* never log audio samples */",
  );
  return (
    "// Kinora local voice worker adapted from vosk-browser 0.0.8 (Apache-2.0)\n" +
    js
  );
}
