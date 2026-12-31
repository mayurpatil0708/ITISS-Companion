/**
 * Concise, verified Quick Revision Reference Library for CCEE preparation.
 * Covers core ports, Linux networking, firewalls, VPN/IPsec, cryptography,
 * digital signatures, certificate formats, PKI standards, cyber forensics,
 * evidence handling, compliance frameworks, security concepts, and confusions.
 */

export interface QuickRevisionSection {
  id: string;
  category: string;
  title: string;
  subject: string;
  summary: string;
  items: { label: string; detail: string; code?: string }[];
}

export const QUICK_REVISION_SECTIONS: QuickRevisionSection[] = [
  {
    id: 'ports-protocols',
    category: 'Networking',
    title: 'Important Ports & Protocols',
    subject: 'ndc',
    summary: 'Frequently tested TCP/UDP port numbers for firewall rules and packet analysis.',
    items: [
      { label: 'SSH / SFTP / SCP', detail: 'TCP 22 — Encrypted remote administration and file transfer.' },
      { label: 'DNS', detail: 'UDP 53 (queries) / TCP 53 (zone transfers, large responses, DNSSEC).' },
      { label: 'SMTP / SMTPS / Submission', detail: 'TCP 25 (relay), TCP 465 (implicit TLS), TCP 587 (STARTTLS).' },
      { label: 'HTTP / HTTPS', detail: 'TCP 80 (plaintext), TCP 443 (TLS encrypted).' },
      { label: 'Kerberos', detail: 'TCP/UDP 88 — Ticket-based authentication in AD/enterprise.' },
      { label: 'LDAP / LDAPS', detail: 'TCP 389 (LDAP / StartTLS), TCP 636 (LDAPS).' },
      { label: 'SNMP / Traps', detail: 'UDP 161 (polling), UDP 162 (traps/informs).' },
      { label: 'Syslog / Syslog-TLS', detail: 'UDP 514 (legacy), TCP 6514 (TLS encrypted).' },
      { label: 'IPsec IKE / NAT-T', detail: 'UDP 500 (IKE), UDP 4500 (NAT-Traversal), IP proto 50 (ESP), 51 (AH).' },
      { label: 'RDP / SMB', detail: 'TCP 3389 (RDP), TCP 445 (SMB).' },
    ],
  },
  {
    id: 'linux-networking',
    category: 'Linux',
    title: 'Linux Networking Commands',
    subject: 'ndc',
    summary: 'Core iproute2, socket, DNS, and packet capture CLI tools.',
    items: [
      { label: 'Interfaces & IPs', detail: 'Display/manage IPv4/IPv6 addresses.', code: 'ip -br addr show' },
      { label: 'Routing table', detail: 'Inspect kernel routes and gateways.', code: 'ip route show' },
      { label: 'Listening sockets', detail: 'Show TCP/UDP listening sockets with process names.', code: 'ss -tulnp' },
      { label: 'Packet capture', detail: 'Capture packets on eth0 matching a host/port filter.', code: 'tcpdump -i eth0 -n port 443 -w cap.pcap' },
      { label: 'DNS lookup', detail: 'Query DNS records directly and verify TTL/answers.', code: 'dig +short example.com MX' },
    ],
  },
  {
    id: 'firewall-commands',
    category: 'Defense',
    title: 'Firewall & Netfilter Commands',
    subject: 'ndc',
    summary: 'Stateful filtering, NAT, and nftables/iptables essentials.',
    items: [
      { label: 'List iptables rules', detail: 'Show filter rules with line numbers and numeric IPs.', code: 'iptables -L -n -v --line-numbers' },
      { label: 'NAT table', detail: 'Inspect SNAT/MASQUERADE/DNAT rules.', code: 'iptables -t nat -L -n -v' },
      { label: 'Allow established traffic', detail: 'Stateful return-traffic rule.', code: 'iptables -A INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT' },
      { label: 'nftables ruleset', detail: 'Inspect complete modern Netfilter ruleset.', code: 'nft list ruleset' },
      { label: 'Default-deny policy', detail: 'Drop unmatched inbound/forwarded packets.', code: 'iptables -P INPUT DROP && iptables -P FORWARD DROP' },
    ],
  },
  {
    id: 'vpn-ipsec',
    category: 'Defense',
    title: 'VPN & IPsec Concepts',
    subject: 'ndc',
    summary: 'Key distinctions between Tunnel/Transport mode and AH/ESP.',
    items: [
      { label: 'Transport Mode', detail: 'Encrypts/authenticates payload only; keeps original IP header (host-to-host).' },
      { label: 'Tunnel Mode', detail: 'Encapsulates entire original IP packet inside a new IP header (site-to-site VPN).' },
      { label: 'AH (Protocol 51)', detail: 'Authentication Header — integrity & origin auth only, NO encryption; breaks with NAT.' },
      { label: 'ESP (Protocol 50)', detail: 'Encapsulating Security Payload — confidentiality, integrity, and optional auth; NAT-T compatible via UDP 4500.' },
      { label: 'IKE Phase 1 vs Phase 2', detail: 'Phase 1 builds the management ISAKMP SA; Phase 2 negotiates IPsec traffic SAs.' },
    ],
  },
  {
    id: 'cryptography',
    category: 'PKI',
    title: 'Cryptography Concepts',
    subject: 'pki',
    summary: 'Symmetric, asymmetric, hashing, and KDF properties.',
    items: [
      { label: 'Symmetric (AES-GCM, ChaCha20)', detail: 'Fast, shared secret key; provides confidentiality (and integrity with AEAD).' },
      { label: 'Asymmetric (RSA, ECDSA, Ed25519)', detail: 'Public/private key pair; slower, used for key exchange and digital signatures.' },
      { label: 'Cryptographic Hash (SHA-256/SHA-3)', detail: 'One-way fixed-size digest; provides integrity, NOT confidentiality.' },
      { label: 'HMAC', detail: 'Keyed hash proving both integrity and authenticity with a shared secret.' },
      { label: 'Diffie-Hellman / ECDHE', detail: 'Establishes a shared secret over an untrusted channel; ephemeral (E) enables PFS.' },
    ],
  },
  {
    id: 'digital-signatures',
    category: 'PKI',
    title: 'Digital Signatures',
    subject: 'pki',
    summary: 'Signing vs encrypting key usage.',
    items: [
      { label: 'Sign', detail: 'Hash the message → encrypt/sign digest with sender’s PRIVATE key.' },
      { label: 'Verify', detail: 'Re-hash message and verify signature with sender’s PUBLIC key.' },
      { label: 'Guarantees', detail: 'Integrity, authenticity, and non-repudiation (does NOT hide plaintext).' },
      { label: 'Timestamping (RFC 3161)', detail: 'TSA signs hash + trusted time to prove a signature existed before cert expiry/revocation.' },
    ],
  },
  {
    id: 'certificate-formats',
    category: 'PKI',
    title: 'Certificate & Key Formats',
    subject: 'pki',
    summary: 'Common X.509 and PKCS container extensions.',
    items: [
      { label: 'PEM (.pem, .crt, .key)', detail: 'Base64-encoded ASCII wrapped in BEGIN/END headers; common on Linux/OpenSSL.' },
      { label: 'DER (.der, .cer)', detail: 'Raw binary ASN.1 encoding; common in Windows and Java.' },
      { label: 'PKCS #7 (.p7b, .p7c)', detail: 'Certificate chain / signed data bundle; NO private key.' },
      { label: 'PKCS #8 (.key, .pk8)', detail: 'Standardized private-key container (plaintext or encrypted).' },
      { label: 'PKCS #10 (.csr)', detail: 'Certificate Signing Request containing subject + public key.' },
      { label: 'PKCS #12 (.p12, .pfx)', detail: 'Password-protected archive storing private key + certificate (+ chain).' },
    ],
  },
  {
    id: 'pki-standards',
    category: 'PKI',
    title: 'PKI Standards & Revocation',
    subject: 'pki',
    summary: 'Trust hierarchy, revocation checks, and OpenSSL verification.',
    items: [
      { label: 'CRL vs OCSP', detail: 'CRL is a periodically published list of revoked serials; OCSP returns real-time status.' },
      { label: 'OCSP Stapling', detail: 'Server caches signed OCSP response and delivers it in TLS handshake (privacy + latency).' },
      { label: 'X.509 v3 Extensions', detail: 'SAN (domains/IPs), Key Usage, Extended Key Usage, Basic Constraints (CA:TRUE/FALSE).' },
      { label: 'Verify cert chain', detail: 'Inspect certificate validity and trust path.', code: 'openssl x509 -in server.crt -noout -text' },
    ],
  },
  {
    id: 'forensics-tools',
    category: 'Forensics',
    title: 'Cyber Forensics Tools & Commands',
    subject: 'cyber-forensics',
    summary: 'Acquisition, hashing, carving, and memory/disk inspection.',
    items: [
      { label: 'Disk imaging', detail: 'Bit-stream acquisition with error handling (prefer write-blocker).', code: 'dc3dd if=/dev/sdb of=disk.dd hash=sha256 log=acq.log' },
      { label: 'Verify hash', detail: 'Confirm forensic copy matches original digest.', code: 'sha256sum disk.dd' },
      { label: 'Magic bytes / file type', detail: 'Identify actual format independent of extension.', code: 'file suspect.bin && xxd -l 32 suspect.bin' },
      { label: 'Common signatures', detail: 'JPEG: FF D8 FF · PNG: 89 50 4E 47 · PDF: 25 50 44 46 (%PDF) · ZIP/DOCX: 50 4B 03 04.' },
      { label: 'Live volatile Linux artifacts', detail: 'Processes, network sockets, open files, users, routes (collect volatile first).' },
    ],
  },
  {
    id: 'evidence-handling',
    category: 'Forensics',
    title: 'Evidence Handling & Chain of Custody',
    subject: 'cyber-forensics',
    summary: 'Order of volatility and courtroom admissibility essentials.',
    items: [
      { label: 'Order of Volatility (RFC 3227)', detail: 'CPU registers/cache → RAM & routing/ARP/process tables → temp files → disk → remote logs → backups.' },
      { label: 'Chain of Custody', detail: 'Unbroken log documenting who collected, transferred, stored, accessed, and analyzed evidence.' },
      { label: 'Working Copy Rule', detail: 'Seal master image read-only with verified hash; perform all analysis strictly on verified copies.' },
      { label: 'Faraday Bag', detail: 'Shields seized mobile devices from remote wipe or cellular/Wi-Fi state alteration.' },
    ],
  },
  {
    id: 'compliance-standards',
    category: 'Compliance',
    title: 'Compliance & Audit Standards',
    subject: 'compliance-audit',
    summary: 'Key frameworks referenced in CCEE Compliance Audit.',
    items: [
      { label: 'ISO/IEC 27001 / 27002', detail: '27001 specifies ISMS requirements (certifiable); 27002 provides control implementation guidance.' },
      { label: 'NIST CSF', detail: 'Core functions (CSF 2.0 adds Govern): Govern, Identify, Protect, Detect, Respond, Recover.' },
      { label: 'GDPR', detail: 'EU data protection regulation: lawful basis, data minimization, subject rights, 72-hour breach notice.' },
      { label: 'PCI DSS / HIPAA', detail: 'PCI DSS protects cardholder data; HIPAA protects ePHI in healthcare.' },
      { label: 'Indian IT Act 2000 / DPDP Act 2023', detail: 'Legal recognition of electronic records/digital signatures, cyber offences, and personal data duties.' },
    ],
  },
  {
    id: 'security-terminology',
    category: 'Security',
    title: 'Core Security Terminology',
    subject: 'security-concepts',
    summary: 'CIA, OWASP controls, and defense-in-depth essentials.',
    items: [
      { label: 'CIA Triad + AAA', detail: 'Confidentiality, Integrity, Availability; Authentication, Authorization, Accounting.' },
      { label: 'SQLi vs XSS vs CSRF', detail: 'SQLi injects DB queries (fix: parameterized queries); XSS injects script into victim browser (output encoding/CSP); CSRF abuses ambient cookies (CSRF token + SameSite).' },
      { label: 'Vulnerability Scan vs Pen Test', detail: 'Scanning identifies potential flaws automatically; penetration testing safely exploits authorized targets to prove impact.' },
      { label: 'RPO vs RTO', detail: 'RPO = max tolerable data loss (time); RTO = max tolerable downtime to restore service.' },
    ],
  },
  {
    id: 'commonly-confused',
    category: 'Recall',
    title: 'Frequently Confused Concepts',
    subject: 'security-concepts',
    summary: 'High-frequency exam distractor pairs.',
    items: [
      { label: 'IDS vs IPS', detail: 'IDS is passive/out-of-band (detect & alert); IPS is inline (detect & actively block).' },
      { label: 'Hashing vs Encryption vs Encoding', detail: 'Hash is one-way; Encryption is reversible with a key; Encoding (Base64) is reversible without a key.' },
      { label: 'Authentication vs Authorization', detail: 'AuthN verifies identity (who you are); AuthZ verifies permissions (what you can access).' },
      { label: 'Symmetric Encryption vs Digital Signature', detail: 'Encryption uses recipient’s PUBLIC key (confidentiality); Signing uses sender’s PRIVATE key (authenticity/integrity).' },
      { label: 'False Positive vs False Negative', detail: 'FP = benign flagged as malicious (alert fatigue); FN = malicious missed as benign (dangerous breach).' },
    ],
  },
];
