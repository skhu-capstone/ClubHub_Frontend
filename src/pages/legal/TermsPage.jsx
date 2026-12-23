import LegalLayout from "./LegalLayout";
import { termsDocument } from "./termsDocument";

export default function TermsPage() {
  return <LegalLayout type="terms" document={termsDocument} />;
}
