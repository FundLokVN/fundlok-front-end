import { ReferralCaptureHandler } from "@/components/referral-capture-handler";
import ProjectApplicationClient from "./project-application-client";

export default function ProjectApplicationPage() {
  return (
    <>
      <ProjectApplicationClient />
      {/* An SME lands here after its first sign-in. */}
      <ReferralCaptureHandler />
    </>
  );
}
