import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer";
import { Box3 } from "three";
export async function parts() {
  const r = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(new Uint8Array(readFileSync("assets/anatomy.glb")).buffer, "");
  r.scene.updateMatrixWorld();
  const out = [];
  r.scene.traverse((m) => {
    if (m.isMesh) out.push(m);
  });
  return out;
}
if (process.argv.includes("--bounds")) {
  const p = await parts();
  console.log(
    p.length,
    p[0].userData,
    p[0].geometry.attributes.position.array.constructor.name,
    p[0].matrixWorld.elements,
  );
  for (const m of p) {
    const b = new Box3().setFromObject(m),
      u = m.userData;
    if (
      u.side !== "right" &&
      /humerus|femur|fibula|talus|scapula|hip bone|patella|tibia|ulna|radius|metacarpal III|deltoid|clavicle|calcaneus|sternum|atlas|sacrum|lumbar vertebra 5|mandible|cervical vertebra 7|rib 1$|rectus femoris|gluteus maximus|pectoralis major/i.test(
        u.name,
      )
    )
      console.log(
        u.name,
        [...b.min.toArray(), ...b.max.toArray()]
          .map((x) => Math.round(x * 1000))
          .join(" "),
      );
  }
  console.log(
    [
      ...new Set(
        p
          .filter((m) => m.userData.side !== "right")
          .map((m) => m.userData.name.replace(/Left |[0-9]/g, "")),
      ),
    ].join(";"),
  );
}
