import PortalSignupForm from '@shared/components/auth/PortalSignupForm'
import { institutionPath } from '../theme'
import '../styles/institution.css'

export default function InstitutionSignup() {
  return (
    <PortalSignupForm
      portal="institution"
      portalLabel="Institution"
      icon="🏛️"
      accent="#2563EB"
      accentLight="#60A5FA"
      loginPath={institutionPath('login')}
      cssClass="institution-module"
    />
  )
}
