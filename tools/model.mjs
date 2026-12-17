import {NodeIO} from '@gltf-transform/core'
import {MeshoptDecoder} from 'meshoptimizer'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
await MeshoptDecoder.ready
const doc=await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder}).read('node_modules/open-anatomy-3d/models/anatomy-male.glb')
import {prune} from '@gltf-transform/functions'
import {MeshoptEncoder} from 'meshoptimizer'
await MeshoptEncoder.ready
const keep='chest_muscles foot_muscles hand_muscles deltoid trapezius spine_cervical sternum foot hand spine_thoracic skull spine_lumbar teeth forearm_muscles mandible neck_muscles upper_arm_muscles calf back_muscles adductors clavicle ribs shin_muscles abdominal_muscles femur lower_leg gluteal pelvis humerus iliopsoas rotator_cuff patella forearm quadriceps scapula hamstrings'.split(' ')
for(const n of doc.getRoot().listNodes())if(n.getMesh()&&!keep.includes(n.getName().replace(/_[lr]$/,'')))n.dispose()
await doc.transform(prune())
await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder}).write('../body.glb',doc)
