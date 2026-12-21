/** Réduit une photo de téléphone (plusieurs Mo) à quelques dizaines de Ko avant l'envoi. */
export async function reduirePhoto(fichier: File, cote = 640): Promise<Blob> {
  const image = await createImageBitmap(fichier)
  const echelle = Math.min(1, cote / Math.max(image.width, image.height))
  const toile = document.createElement('canvas')
  toile.width = Math.round(image.width * echelle)
  toile.height = Math.round(image.height * echelle)
  toile.getContext('2d')!.drawImage(image, 0, 0, toile.width, toile.height)
  return new Promise((ok, echec) => toile.toBlob(b => (b ? ok(b) : echec(new Error('Photo illisible.'))), 'image/jpeg', 0.8))
}
