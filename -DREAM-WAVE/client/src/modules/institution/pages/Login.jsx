import { useEffect } from 'react'
import PortalLoginForm from '@shared/components/auth/PortalLoginForm'
import { setSelectedPortal } from '@shared/auth/portalSession'
import '../styles/institution.css'

/**
 * Institution / College login — Institution blue accent theme.
 */
export default function InstitutionLogin() {
  useEffect(() => {
    setSelectedPortal('institution')
  }, [])

  return (
    <PortalLoginForm
      portal="institution"
      portalLabel="College / Institution Portal"
      icon="🏛️"
      accent="#2563EB"
      accentLight="#60A5FA"
      signupPath="/institution/signup"
      cssClass="institution-module"
    />
  )
}
