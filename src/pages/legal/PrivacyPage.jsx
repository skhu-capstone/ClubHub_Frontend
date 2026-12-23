import LegalLayout from "./LegalLayout";
import { legalDocuments } from "./legalDocuments";

export default function PrivacyPage() {
  return <LegalLayout type="privacy" document={legalDocuments.privacy} />;
}
