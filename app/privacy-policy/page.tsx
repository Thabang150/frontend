import type { Metadata } from 'next';
import { LegalDocument } from '../../components/legal-document';

export const metadata: Metadata = {
  title: 'Privacy Policy | TMTR20',
  description: 'How TMTR20 handles platform account information and website analytics data.',
};

export default function PrivacyPolicyPage() {
  return (
    <LegalDocument currentPage="privacy-policy" title="Privacy Policy">
      <p>
        This policy describes how TMTR20 handles information when you use TMTR20-OS and when
        TMTR20 processes website analytics for a customer. It is effective 1 January 2027.
      </p>

      <h2>1. The service and our roles</h2>
      <p>
        TMTR20-OS provides workspaces for website analytics, page discovery and reporting, and
        optional connections to social platforms. There are two different kinds of information
        described here:
      </p>
      <ul>
        <li>
          <strong>Platform information</strong> is used to create and administer TMTR20 accounts,
          workspaces, websites and social connections.
        </li>
        <li>
          <strong>Website visitor analytics</strong> is collected from a customer&apos;s website
          through the TMTR20 tracking script and processed to provide that customer with analytics.
          The customer chooses whether and how to install the script. The customer is responsible
          for providing notices and obtaining any consent required for its website. The parties&apos;
          legal responsibilities for this data depend on the circumstances and applicable law.
        </li>
      </ul>

      <h2>2. Information used to operate TMTR20</h2>
      <p>Depending on how you use the service, TMTR20 may process:</p>
      <ul>
        <li>
          <strong>Account and authentication information:</strong> name, email address, account
          status and role, a password hash (not the plain-text password), and authentication or
          password-recovery records.
        </li>
        <li>
          <strong>Workspace information:</strong> workspace names, membership and permissions,
          invitations, member email addresses, and records of workspace administration and social
          connection activity.
        </li>
        <li>
          <strong>Website information:</strong> website names, domains, URLs, configuration,
          discovered page URLs and available page titles, canonical URLs, descriptions and
          headings. Where screenshot capture is enabled, page screenshots may also be stored.
        </li>
        <li>
          <strong>Social integration information:</strong> provider account or channel identifiers,
          names, usernames, profile images and the metrics or media information made available by
          the connected provider and permissions. The details vary by platform.
        </li>
      </ul>

      <h2>3. Website visitor analytics processed for customers</h2>
      <p>
        When a customer installs the TMTR20 tracking script, it can send event records associated
        with a website visitor and browsing session. These records may include:
      </p>
      <ul>
        <li>
          A pseudonymous visitor identifier stored in the website&apos;s browser local storage and
          a session identifier stored in session storage. The script starts a new session after
          approximately 30 minutes from the existing session&apos;s start.
        </li>
        <li>
          Page views and page discovery; the page URL and path (including query string), referrer,
          and available UTM campaign parameters. Page discovery can include linked page URLs and
          page title, canonical URL, description and heading information.
        </li>
        <li>
          Events and timestamps such as session starts, scroll depth, active engagement time,
          clicks, repeated or unresponsive clicks, and form start, submission or abandonment.
          Click events can include normalized click position, element type and an optional
          customer-supplied element ID. Form events record a form identifier and action URL, not
          the form&apos;s field values or keystrokes.
        </li>
        <li>
          Where a visitor selects a phone, email or WhatsApp link, the associated link destination
          may be included in the event.
        </li>
        <li>
          Device category, browser name, operating system, language, time zone, and broad viewport
          and screen-size categories. The tracking event does not include a raw browser user-agent
          string.
        </li>
        <li>
          The tracking API can accept an optional country value if a customer or integration
          supplies one; the bundled browser script does not infer country.
        </li>
      </ul>
      <p>
        TMTR20 also groups events into session records that can include landing and exit pages,
        page-view counts, attribution parameters, engagement time and maximum scroll depth.
        Customer-supplied event metadata is also accepted within the tracking API&apos;s limits.
      </p>
      <p>
        The tracking event records do not include a raw IP address field. Network and hosting
        infrastructure may process connection information needed to deliver and protect requests;
        provider logging practices depend on the deployment. Page URLs, referrers, query strings,
        form action URLs and customer-supplied metadata can themselves contain personal or sensitive
        information. Customers should avoid placing such information in URLs or tracking metadata
        unless necessary and lawful.
      </p>

      <h2>4. Social accounts and third-party platforms</h2>
      <p>
        An authorised workspace user may connect Instagram, Facebook, YouTube, TikTok or LinkedIn
        through that provider&apos;s authorisation process. TMTR20 does not ask users to provide
        their social-platform passwords. The provider may share account identifiers, profile or
        channel information, and available statistics or media metrics according to the
        permissions granted and the provider&apos;s APIs. For LinkedIn, available data depends on
        the products and permissions LinkedIn has approved for the TMTR20 app. TMTR20 stores
        the connected member&apos;s returned name and profile photo, organization page identifiers
        and returned metrics, but does not store LinkedIn post text. The LinkedIn connection action
        tells the member about storing their name and photo before authorization.
      </p>
      <p>
        Social access and refresh tokens are stored by the backend in encrypted form using
        AES-256-GCM. They are not included in the social connection information returned to the
        frontend. Disconnecting a social account removes its stored credentials; historical
        metric snapshots for providers other than LinkedIn may remain. You can revoke TMTR20&apos;s
        access from the relevant provider.
        LinkedIn disconnection removes TMTR20&apos;s locally stored credentials, profile details,
        organization metadata and metric snapshots; TMTR20 does not call a LinkedIn token-revocation
        endpoint, so access can also be revoked in LinkedIn account settings. The provider
        independently controls its services, data and privacy practices.
      </p>

      <h2>5. How information is used</h2>
      <p>TMTR20 uses information as needed to:</p>
      <ul>
        <li>authenticate users and administer accounts, workspaces, permissions and invitations;</li>
        <li>collect, organise and display customer website analytics and page information;</li>
        <li>connect to social providers, synchronise permitted metrics and display reports;</li>
        <li>send account, password-recovery, invitation and configured report emails;</li>
        <li>maintain, secure, troubleshoot and improve the service and respond to requests.</li>
      </ul>
      <p>
        Website visitor analytics are processed to provide the customer&apos;s requested service.
        This policy does not authorise customers to track visitors unlawfully or beyond the
        disclosures and choices they provide.
      </p>

      <h2>6. Storage technologies</h2>
      <p>
        The TMTR20 tracking script uses browser local storage for its visitor identifier and session
        storage for its session identifier; it does not set a tracking cookie. TMTR20&apos;s web
        application stores authentication tokens in browser local storage rather than in
        authentication cookies. Browser storage can be cleared through browser settings. This
        description concerns TMTR20&apos;s current application and script; third-party services or
        customer website code may use other technologies.
      </p>

      <h2>7. Service providers and sharing</h2>
      <p>
        TMTR20 shares information only as needed to provide and operate the service, including with:
      </p>
      <ul>
        <li>
          Hosting and database infrastructure. The production frontend is hosted through Vercel,
          the backend through Render, and application records are stored in MongoDB. Data location
          and infrastructure logging depend on deployment configuration.
        </li>
        <li>
          Resend, for configured transactional email such as password recovery, workspace
          invitations and reports.
        </li>
        <li>
          Google, Meta, TikTok and LinkedIn, when a user authorises a connection and TMTR20 makes
          permitted API requests.
        </li>
        <li>
          An S3-compatible object-storage service, if screenshot storage is enabled for the
          deployment. The specific storage provider is determined by configuration.
        </li>
      </ul>
      <p>
        These providers process information under their own terms and privacy notices. Depending
        on provider and deployment configuration, information may be processed in countries other
        than the country where you are located.
      </p>

      <h2>8. Security</h2>
      <p>
        The current implementation uses measures including bcrypt password hashing, signed
        authentication tokens, hashed refresh-token records, role-based access controls and
        encryption of social credentials with AES-256-GCM. No method of storage or transmission is
        completely secure, and these measures are not a guarantee or certification. Users should
        protect their account credentials and promptly report suspected unauthorised access.
      </p>

      <h2>9. Retention, disconnection and deletion</h2>
      <p>
        Security-related records have configured expirations, including password-recovery records
        after 30 minutes and refresh-token records after seven days. The current implementation
        does not establish a fixed automatic retention period for website event and session records
        or non-LinkedIn social metric snapshots. LinkedIn organization names and vanity names are
        cached for no more than 30 days; organization reporting metrics are retained for up to one
        year; and LinkedIn member analytics snapshots are retained for up to 48 hours. These
        LinkedIn periods follow the most restrictive applicable storage periods identified in the
        LinkedIn Developer documentation. Disconnecting LinkedIn deletes its local profile details,
        organization records and metric snapshots. Disconnecting other social accounts removes
        credentials but does not necessarily remove historical metrics. Archiving a website does
        not delete its analytics records. There is no self-service account-deletion flow in the
        application.
      </p>
      <p>
        To ask about access, correction or deletion of platform information, contact
        <a href="mailto:thabang@tmtr20.com">thabang@tmtr20.com</a>. If your request concerns visitor
        analytics on a customer&apos;s website, contact that website operator as well; where TMTR20
        processes the information for the customer, the request may need to be handled with the
        customer&apos;s instructions. We will assess requests under applicable law and explain if a
        request cannot be completed.
      </p>

      <h2>10. Your choices and South African privacy context</h2>
      <p>
        You may disconnect a social integration, revoke its permissions with the provider, or
        contact us about your platform account information. Website visitors can use their browser
        settings to clear local and session storage and can contact the website operator about
        tracking on that site.
      </p>
      <p>
        Where South Africa&apos;s Protection of Personal Information Act (POPIA) applies, individuals
        may have rights concerning access to, correction of, objection to or deletion of personal
        information, subject to the law and its exceptions. You may contact TMTR20 using the
        details below with a privacy request or concern. This policy does not claim a certification or
        replace any notices a customer must provide to its own website visitors.
      </p>

      <h2>11. Changes and contact</h2>
      <p>
        We may update this policy to reflect service or legal changes. The current version will be
        published at this URL with its effective date.
      </p>
      <p>
        Privacy questions and requests: <a href="mailto:thabang@tmtr20.com">thabang@tmtr20.com</a>.
      </p>
    </LegalDocument>
  );
}
