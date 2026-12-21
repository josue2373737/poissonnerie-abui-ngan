import { Link } from 'react-router'
import { Poisson } from './Icones'

export default function Marque() {
  return (
    <Link className="marque" to="/">
      <i><Poisson /></i>
      <span><b>Abui ngan</b><small>Poissonnerie</small></span>
    </Link>
  )
}
