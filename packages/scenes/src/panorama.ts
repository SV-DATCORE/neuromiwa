// Les images qui entourent le visiteur. Le tissu est le même dans le cerveau et autour du neurone : on ne change pas de lieu en plongeant.
import { EquirectangularReflectionMapping, LinearFilter, RepeatWrapping, SRGBColorSpace, TextureLoader, type Node, type Texture } from 'three/webgpu';
import { equirectUV, texture, vec2 } from 'three/tsl';
import { telecharger } from '@neuromiwa/engine';

const TOUR_DU_TISSU = 0.43; // tourne le panorama : ses plus beaux faisceaux sont devant quand on entre

async function lireImage(adresse: string): Promise<Texture> {
  const locale = URL.createObjectURL(await telecharger(adresse));
  const image = await new TextureLoader().loadAsync(locale).finally(() => { URL.revokeObjectURL(locale); });
  // Sans mipmaps, sinon une couture apparaît à l'arrière du panorama.
  return Object.assign(image, { colorSpace: SRGBColorSpace, mapping: EquirectangularReflectionMapping, wrapS: RepeatWrapping, generateMipmaps: false, minFilter: LinearFilter });
}

// Deux échelles qui montrent le même tissu partagent la même image : une seule copie dans la mémoire du téléphone.
interface Pret { readonly image: Promise<Texture>; readonly usages: number }
const prets = new Map<string, Pret>();
export async function chargerPanorama(adresse: string): Promise<Texture> {
  const cle = new URL(adresse, document.baseURI).href;
  const pret = prets.get(cle);
  const image = pret?.image ?? lireImage(cle);
  prets.set(cle, { image, usages: (pret?.usages ?? 0) + 1 });
  try {
    const texture = await image;
    texture.name = cle;
    return texture;
  } catch (erreur) {
    prets.delete(cle); // une image manquée sera redemandée
    throw erreur;
  }
}
export function rendrePanorama(image: Texture): void {
  const pret = prets.get(image.name);
  if (pret && pret.usages > 1) { prets.set(image.name, { ...pret, usages: pret.usages - 1 }); return; }
  prets.delete(image.name);
  image.dispose();
}
export const lireTissu = (tissu: Texture) => (direction: Node<'vec3'>): Node<'vec3'> =>
  texture(tissu, equirectUV(direction).add(vec2(TOUR_DU_TISSU, 0))).rgb.mul(1.3);
