import PortalSignupForm from '@shared/components/auth/PortalSignupForm'
import { companyPath } from '../theme'
import '../styles/company.css'

export default function CompanySignup() {
  return (
    <PortalSignupForm
      portal="company"
      portalLabel="Company"
      icon="🏢"
      accent="#F97316"
      accentLight="#FB923C"
      loginPath={companyPath('login')}
      cssClass="company-module"
    />
  )
}
