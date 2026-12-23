// Déplacements de la caméra : sens, distance et point visé changent ensemble, sans à-coup.
import * as THREE from 'three/webgpu';

const adoucir = (u) => u * u * u * (u * (u * 6 - 15) + 10);

export function creerVol(camera, controles, calme) {
  let numero = 0;
  const poser = (cible, sens, distance) => {
    controles.target.copy(cible);
    camera.position.copy(cible).addScaledVector(sens, distance);
    controles.update();
  };
  const arreter = () => { numero += 1; };
  // Tout manque de précision (cible, sens ou distance absents) garde la valeur actuelle.
  const aller = ({ cible, sens, distance, duree = 1400 }) => {
    arreter();
    const moi = numero;
    const ecart = camera.position.clone().sub(controles.target);
    const depart = { cible: controles.target.clone(), sens: ecart.clone().normalize(), distance: ecart.length() };
    const fin = { cible: cible ?? depart.cible, sens: (sens ?? depart.sens).clone().normalize(), distance: distance ?? depart.distance };
    if (calme.matches) { poser(fin.cible, fin.sens, fin.distance); return Promise.resolve(); }
    const rotation = new THREE.Quaternion().setFromUnitVectors(depart.sens, fin.sens);
    const debut = performance.now();
    return new Promise((finir) => {
      const etape = (t) => {
        if (moi !== numero) return finir();
        const u = adoucir(Math.min(1, Math.max(0, (t - debut) / duree)));
        poser(
          depart.cible.clone().lerp(fin.cible, u),
          depart.sens.clone().applyQuaternion(new THREE.Quaternion().slerp(rotation, u)),
          depart.distance * (fin.distance / depart.distance) ** u,
        );
        return u < 1 ? requestAnimationFrame(etape) : finir();
      };
      requestAnimationFrame(etape);
    });
  };
  return { aller, arreter };
}
