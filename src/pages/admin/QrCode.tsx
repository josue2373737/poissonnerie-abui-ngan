import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export default function QrCode() {
  const adresse = `${location.origin}/comptoir`
  const [image, setImage] = useState('')
  useEffect(() => {
    QRCode.toDataURL(adresse, { width: 900, margin: 2, color: { dark: '#082d43', light: '#ffffff' } }).then(setImage)
  }, [adresse])
  const essai = ['localhost', '127.0.0.1'].includes(location.hostname)

  return (
    <>
      <header className="entete sans-impression"><h1>QR code de la caisse</h1></header>
      <main>
        {essai && <p className="alerte sans-impression">N'imprimez pas encore : ce code ne fonctionnera qu'une fois l'application en ligne.</p>}
        <div className="affichette">
          <img src="/logo.jpg" alt="Poissonnerie Abui ngan" />
          <h2>Scannez pour déclarer vos achats</h2>
          {image && <img src={image} alt={`QR code vers ${adresse}`} />}
          <p>{adresse}</p>
        </div>
        <button className="bouton sans-impression" onClick={() => print()}>Imprimer l'affichette</button>
      </main>
    </>
  )
}
