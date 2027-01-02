import type { Metadata } from 'next';
import { LegalDocument } from '../../components/legal-document';

export const metadata: Metadata = {
  title: 'Terms of Service | TMTR20',
  description: 'Terms for using the TMTR20-OS website analytics and reporting service.',
};

export default function TermsOfServicePage() {
  return (
    <LegalDocument currentPage="terms-of-service" title="Terms of Service">
      <p>
        These Terms govern your access to and use of TMTR20-OS. By creating an account or using
        the service, you agree to these Terms. They are effective 1 January 2027.
      </p>

      <h2>1. The service</h2>
      <p>
        TMTR20-OS provides account and workspace management, website tracking and analytics,
        website page discovery, reporting, and optional connections for viewing metrics made
        available by Instagram, Facebook, YouTube, TikTok and LinkedIn. Features may change over time.
        Connecting social accounts does not make TMTR20 a publisher or agent for those accounts.
      </p>

      <h2>2. Accounts and workspace permissions</h2>
      <p>
        You must provide accurate account information, keep your sign-in credentials secure and
        promptly tell us if you suspect unauthorised account use. You are responsible for activity
        carried out through your account, subject to applicable law.
      </p>
      <p>
        Workspace owners and administrators can manage workspace settings, members and
        integrations, subject to the permissions provided by the service. Members may have more
        limited access. Owners and administrators are responsible for inviting appropriate users,
        assigning access carefully and removing access when it is no longer needed.
      </p>

      <h2>3. Websites, tracking and authority</h2>
      <p>
        You may add or track only websites that you own or are authorised to manage. You are
        responsible for the website content, your use of analytics, and any notices, consent,
        permissions or other legal requirements that apply to your visitors. You must not use the
        service to track people unlawfully or collect information you do not have authority to
        process.
      </p>
      <p>
        You are responsible for the URLs and metadata submitted to TMTR20 and should not include
        passwords, payment details or other sensitive information in page URLs or tracking
        metadata unless that processing is necessary and lawful.
      </p>

      <h2>4. Third-party social connections</h2>
      <p>
        You may connect a social account only if you are authorised to act for its owner and have
        authority to grant the requested permissions. Authorisation is handled by the relevant
        provider; TMTR20 does not ask for your social-platform password. You may disconnect an
        account in TMTR20 or revoke access through the provider.
      </p>
      <p>
        Each provider controls its API access, permissions, data, metrics, availability and terms.
        A provider may change or withdraw access at any time. Metrics and reporting depend on what
        that provider makes available, the granted permissions and its definitions. Figures from
        different platforms may not be directly comparable. TMTR20 does not guarantee uninterrupted
        third-party access, availability of particular metrics or specific business outcomes.
      </p>

      <h2>5. Acceptable use</h2>
      <p>You must not use TMTR20-OS to:</p>
      <ul>
        <li>violate law, another person&apos;s rights or a third-party platform&apos;s terms;</li>
        <li>track or process information without the required authority, notice or permission;</li>
        <li>attempt unauthorised access, interfere with service security or disrupt availability;</li>
        <li>transmit malware, abuse the service, or use it to deceive, harass or harm others; or</li>
        <li>circumvent access controls or use integrations for purposes they do not permit.</li>
      </ul>

      <h2>6. Data and intellectual property</h2>
      <p>
        As between you and TMTR20, you retain your rights in the website and account information
        you submit and in your underlying visitor data. You authorise TMTR20 to host, process and
        display that information as needed to provide the service and as described in the
        <a href="/privacy-policy">Privacy Policy</a>. You are responsible for having the rights
        needed to provide it.
      </p>
      <p>
        TMTR20 and its licensors retain rights in the TMTR20-OS software, design, service and
        related materials. These Terms give you a limited, non-exclusive, non-transferable right
        to use the service for your permitted business purposes while your account is active.
      </p>

      <h2>7. Availability, changes and limitations</h2>
      <p>
        We work to operate the service but do not promise it will always be available, error-free
        or compatible with every website or third-party platform. Analytics may be incomplete,
        delayed or different from information shown by a provider or another analytics tool.
        Third-party services are outside TMTR20&apos;s control.
      </p>
      <p>
        We may update, limit or discontinue features. We may suspend access where reasonably
        necessary to protect the service or users, address a security or legal concern, or respond
        to a material breach of these Terms.
      </p>

      <h2>8. Suspension and ending use</h2>
      <p>
        You may stop using the service and disconnect integrations at any time. Workspace owners
        and administrators can manage membership and archive websites through available controls.
        Archiving a website does not itself erase its analytics. Disconnecting LinkedIn deletes its
        locally stored profile details, organization records and metric snapshots; historical
        snapshots for other social providers may remain. Contact{' '}
        <a href="mailto:thabang@tmtr20.com">thabang@tmtr20.com</a> for account or data requests.
      </p>
      <p>
        We may suspend or terminate access for a material breach of these Terms or where required
        by law. Ending access does not automatically delete records already held; retention and
        requests are described in the <a href="/privacy-policy">Privacy Policy</a>.
      </p>

      <h2>9. Disclaimers and liability</h2>
      <p>
        The service and reports are provided for informational and operational use. They are not
        a promise of business performance, and you remain responsible for decisions made using
        them. Nothing in these Terms excludes a right or liability that cannot lawfully be
        excluded.
      </p>
      <p>
        To the maximum extent permitted by applicable law, TMTR20 is not liable for indirect,
        incidental, special or consequential loss arising from use of the service or a third-party
        platform. This limitation does not apply where applicable law prohibits it.
      </p>

      <h2>10. Governing law and contact</h2>
      <p>
        These Terms are governed by the laws of South Africa, subject to any mandatory laws or
        consumer rights that apply to you. If you have a question or dispute about the service,
        please contact us first at <a href="mailto:thabang@tmtr20.com">thabang@tmtr20.com</a>.
      </p>
      <p>
        Read the <a href="/privacy-policy">Privacy Policy</a> for information about personal
        information and data requests.
      </p>
    </LegalDocument>
  );
}
