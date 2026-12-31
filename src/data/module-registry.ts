/**
 * Module Registry — Central source of truth for all PGCP-ITISS modules.
 *
 * CMCE (4 modules): First exam stage, ~3 months into the course.
 * CCEE (5 modules): Second exam stage, ~2-3 months after CMCE.
 *
 * Adding a new module's content:
 *   1. Set `contentStatus` to 'available' or 'partial'
 *   2. Add seed JSON files to src/data/seed/<moduleId>/
 *   3. Register content manifest in src/data/module-content.ts
 *   No frontend redesign or changes to previously implemented modules required.
 */

export type ExamStage = 'cmce' | 'ccee';

export type ContentStatus = 'available' | 'coming_soon' | 'partial';

export interface ModuleCategoryDefinition {
  /** Stable identifier for the category */
  id: string;
  /** Full display name of the category */
  name: string;
  /** Short title for cards and navigation */
  shortTitle: string;
  /** Concise description of what this category covers */
  description: string;
  /** Icon name for rendering */
  icon: string;
  /** Real curriculum topics from the question bank matching this category */
  topicNames: string[];
  /** Optional subject filter (e.g., 'linux', 'windows', 'cross_platform' for COSA) */
  subjectFilter?: string;
  /** Optional estimated question count */
  questionCount?: number;
}

export interface ModuleDefinition {
  /** Stable identifier — never changes once set */
  id: string;
  /** URL-safe slug used in routes */
  slug: string;
  /** Full display name */
  name: string;
  /** Short name for compact UI */
  shortName: string;
  /** Which exam stage this module belongs to */
  examStage: ExamStage;
  /** Brief description of the module */
  description: string;
  /** Total duration in hours (from PGCP-ITISS curriculum) */
  durationHours: number;
  /** Number of curriculum topics */
  topicCount: number;
  /** Lucide icon name */
  icon: string;
  /** Accent color class for badges */
  accentColor: string;
  /** Whether content is uploaded and ready */
  contentStatus: ContentStatus;
  /** Which subjects (question bank files) map to this module */
  subjectMapping: string[];
  /** Sub-categories explicitly configured for this module */
  categories: ModuleCategoryDefinition[];
  /** Display order within the exam stage */
  order: number;
}

export interface ExamStageDefinition {
  id: ExamStage;
  name: string;
  fullName: string;
  description: string;
  icon: string;
  moduleCount: number;
  timing: string;
}

// ─── Exam Stages ─────────────────────────────────────────────

export const EXAM_STAGES: Record<ExamStage, ExamStageDefinition> = {
  cmce: {
    id: 'cmce',
    name: 'CMCE',
    fullName: 'Common Module Comprehensive Examination',
    description: 'First examination stage covering foundational modules — conducted approximately three months into the PGCP-ITISS course.',
    icon: 'BookOpen',
    moduleCount: 4,
    timing: '~3 months into course',
  },
  ccee: {
    id: 'ccee',
    name: 'CCEE',
    fullName: 'Course Comprehensive End Examination',
    description: 'Final examination stage covering specialization modules — conducted approximately two to three months after CMCE.',
    icon: 'Shield',
    moduleCount: 5,
    timing: '~5-6 months into course',
  },
};

// ─── Module Definitions ──────────────────────────────────────

export const MODULE_REGISTRY: ModuleDefinition[] = [
  // ── CMCE Modules (4) ────────────────────────
  {
    id: 'fundamental-computer-networks',
    slug: 'fcn',
    name: 'Fundamental of Computer Networks',
    shortName: 'Networks',
    examStage: 'cmce',
    description: 'OSI and TCP/IP models, IP addressing and subnetting, routing protocols, Ethernet switching, VLANs, network troubleshooting, and network security foundations.',
    durationHours: 120,
    topicCount: 8,
    icon: 'Network',
    accentColor: 'border-nexus-accent/30 text-nexus-accent bg-nexus-accent/10',
    contentStatus: 'available',
    subjectMapping: ['fundamental-computer-networks', 'fcn'],
    categories: [
      {
        id: 'fcn-models-arch',
        name: 'Network Models, Physical Layer & Architecture',
        shortTitle: 'Models & Architecture',
        description: 'OSI 7-layer architecture, TCP/IP protocol suite, data encapsulation, physical layer mediums, cabling standards, topologies, and transmission modes.',
        icon: 'Layers',
        topicNames: ['Network Models & Architecture', 'Physical Layer & Cabling'],
      },
      {
        id: 'fcn-switching-routing',
        name: 'Ethernet Switching, Subnetting & Routing',
        shortTitle: 'Switching & Routing',
        description: 'Ethernet frames, MAC learning, VLANs, 802.1Q trunking, STP, IPv4/IPv6 CIDR subnetting, static routing, and dynamic protocols (OSPF, RIP, BGP).',
        icon: 'Network',
        topicNames: ['Data Link Layer & Switching', 'IP Addressing & Subnetting', 'Network Layer & Routing'],
      },
      {
        id: 'fcn-protocols-security',
        name: 'Transport, Application Protocols & Security',
        shortTitle: 'Protocols & Security',
        description: 'TCP three-way handshake, UDP, DNS, DHCP, HTTP/HTTPS, firewalls, Access Control Lists (ACLs), VPN tunnels, diagnostics, and WAN technologies.',
        icon: 'ShieldCheck',
        topicNames: ['Transport Layer Protocols', 'Application Layer Services & Protocols', 'Network Security, Diagnostics & WAN'],
      },
    ],
    order: 1,
  },
  {
    id: 'programming-concepts',
    slug: 'pc',
    name: 'Advanced Programming Concepts',
    shortName: 'Programming',
    examStage: 'cmce',
    description: 'Relational database modeling with MySQL, SQL DDL/DML, normalization, ACID transactions, Python core syntax, data structures, OOP, socket programming, sysadmin scripting, and exploit fundamentals.',
    durationHours: 90,
    topicCount: 8,
    icon: 'Code2',
    accentColor: 'border-nexus-accent/30 text-nexus-accent bg-nexus-accent/10',
    contentStatus: 'available',
    subjectMapping: ['programming-concepts', 'pc'],
    categories: [
      {
        id: 'pc-database-sql',
        name: 'Relational Database Management & MySQL',
        shortTitle: 'Databases & SQL',
        description: 'DBMS fundamentals, relational data model, ER modeling, normalization (1NF through BCNF), ACID transactions, and MySQL queries (DDL, DML, joins).',
        icon: 'Server',
        topicNames: [
          'Database Management Systems & Relational Model',
          'Database Design, Normalization & Transactions',
          'SQL Queries & DDL/DML',
        ],
      },
      {
        id: 'pc-python-scripting',
        name: 'Python Fundamentals & Core Data Structures',
        shortTitle: 'Python Core',
        description: 'Python syntax, dynamic typing, built-in scalar types, control flow (if/while/for), strings, lists, tuples, dictionaries, and sets (Sessions 6–10).',
        icon: 'Terminal',
        topicNames: ['Python Language Essentials'],
      },
      {
        id: 'pc-python-advanced',
        name: 'Python OOP, Sockets, Scripting & Security',
        shortTitle: 'Python Advanced',
        description: 'Functions, modules, file I/O, regex, OOP principles, exception handling, sysadmin automation with subprocess, network sockets, and exploit scripting (Sessions 11–15).',
        icon: 'Code2',
        topicNames: ['Python Advanced & Object-Oriented'],
      },
    ],
    order: 2,
  },
  {
    id: 'cosa',
    slug: 'cosa',
    name: 'Concepts of Operating System and Administration',
    shortName: 'COSA',
    examStage: 'cmce',
    description: 'Linux process architecture, storage, LVM, systemd, Windows Server 2022 AD DS, Group Policy, PowerShell, Hyper-V, and hybrid cross-platform administration.',
    durationHours: 210,
    topicCount: 8,
    icon: 'Monitor',
    accentColor: 'border-nexus-accent/30 text-nexus-accent bg-nexus-accent/10',
    contentStatus: 'available',
    subjectMapping: ['cosa', 'linux', 'windows', 'cross_platform'],
    categories: [
      {
        id: 'cosa-linux',
        name: 'Linux System Administration & Kernel Architecture',
        shortTitle: 'Linux & OS',
        description: 'Process life cycle, signals, storage hierarchies, LVM volume management, systemd service units, bash I/O, file permissions, and core administration.',
        icon: 'Terminal',
        subjectFilter: 'linux',
        topicNames: [
          'Linux Process & Service Management',
          'Linux Basics & Command Line Interface',
          'Linux Storage & File Systems',
          'Linux User Management & Network Services',
          'Linux Permissions & Security',
          'Operating System Architecture & Concurrency',
        ],
      },
      {
        id: 'cosa-windows',
        name: 'Windows Server 2022 & Active Directory Administration',
        shortTitle: 'Windows Server',
        description: 'Active Directory Domain Services (AD DS), forest trusts, FSMO roles, Group Policy Objects (GPO), PowerShell scripting, Hyper-V, and DNS/DHCP infrastructure.',
        icon: 'Server',
        subjectFilter: 'windows',
        topicNames: ['Windows Group Policy & Administration', 'Windows Server & Active Directory'],
      },
      {
        id: 'cosa-cross-platform',
        name: 'Cross-Platform Enterprise Integration & Authentication',
        shortTitle: 'Cross-Platform',
        description: 'SSSD identity management, Kerberos domain realm join, Samba/NFS file interoperability, PAM authentication, and unified hybrid administration.',
        icon: 'Layers',
        subjectFilter: 'cross_platform',
        topicNames: ['Cross-Platform Integration & Directory Services'],
      },
    ],
    order: 3,
  },
  {
    id: 'it-infrastructure-devops',
    slug: 'itid',
    name: 'IT Infrastructure Management & DevOps',
    shortName: 'Infra & DevOps',
    examStage: 'cmce',
    description: 'Enterprise IT infrastructure, virtualization, containerization with Docker, CI/CD pipelines, cloud fundamentals, and configuration management.',
    durationHours: 120,
    topicCount: 10,
    icon: 'Cloud',
    accentColor: 'border-nexus-accent/30 text-nexus-accent bg-nexus-accent/10',
    contentStatus: 'available',
    subjectMapping: ['it-infrastructure-devops', 'itid', 'iimd'],
    categories: [
      {
        id: 'itid-datacenter-cloud',
        name: 'Data Center Infrastructure, Virtualization & Cloud',
        shortTitle: 'Data Center & Cloud',
        description: 'Server architectures, enterprise SAN/NAS storage, hypervisor virtualization, AWS cloud core services (IAM, EC2, VPC, S3), and cloud networking.',
        icon: 'Cloud',
        topicNames: ['Data Center Infrastructure & Storage', 'Cloud Computing Architecture & AWS'],
      },
      {
        id: 'itid-devops-automation',
        name: 'Containers, CI/CD Pipelines & Automation',
        shortTitle: 'Containers & CI/CD',
        description: 'Docker containerization, Dockerfiles, container networking, Git distributed version control, CI/CD pipeline automation, and Ansible IaC.',
        icon: 'Code2',
        topicNames: [
          'Containers & Orchestration',
          'DevOps Methodologies & CI/CD',
          'Configuration Management & Infrastructure as Code',
          'Version Control with Git',
        ],
      },
      {
        id: 'itid-itil-framework',
        name: 'ITIL Service Management & Operations Framework',
        shortTitle: 'ITIL Framework',
        description: 'ITIL 4 Service Value System, Service Strategy, Service Design, Service Transition, Service Operation, Continual Service Improvement (CSI), and RACI matrix.',
        icon: 'ClipboardCheck',
        topicNames: [
          'ITIL Core Concepts & Service Strategy',
          'ITIL Service Design',
          'ITIL Service Transition',
          'ITIL Service Operation & Improvement',
        ],
      },
    ],
    order: 4,
  },

  // ── CCEE Modules (5) ────────────────────────
  {
    id: 'compliance-audit',
    slug: 'ca',
    name: 'Compliance Audit',
    shortName: 'Compliance Audit',
    examStage: 'ccee',
    description: 'Audit principles and phases, NIST CSF, GDPR, ISO/IEC 27000 family, financial controls, HIPAA/PCI DSS, CIS safeguards, and Indian legislation.',
    durationHours: 30,
    topicCount: 10,
    icon: 'ClipboardCheck',
    accentColor: 'border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10',
    contentStatus: 'available',
    subjectMapping: ['compliance-audit'],
    categories: [
      {
        id: 'ca-audit-evaluation',
        name: 'Audit Principles, Evaluation & NIST CSF',
        shortTitle: 'Audit & NIST CSF',
        description: 'Security audit principles, lifecycle phases, security evaluation frameworks, and NIST Cybersecurity Framework.',
        icon: 'ClipboardCheck',
        topicNames: ['Audit and security evaluation'],
      },
      {
        id: 'ca-management-assurance',
        name: 'Management Systems, GDPR & Governance',
        shortTitle: 'ISMS & Governance',
        description: 'GDPR, ISO/IEC 27000 family, financial controls, assurance reports, and enterprise IT governance.',
        icon: 'ShieldCheck',
        topicNames: ['Management systems and assurance'],
      },
      {
        id: 'ca-standards-legislation',
        name: 'Sector Standards, Security Engineering & Indian Law',
        shortTitle: 'Standards & Law',
        description: 'HIPAA, PCI DSS, CIS safeguards, systems security engineering maturity, Indian legislation, and bank audit cases.',
        icon: 'FileText',
        topicNames: [
          'Sector standards and security engineering',
          'Indian legislation and audit cases',
        ],
      },
    ],
    order: 1,
  },
  {
    id: 'security-concepts',
    slug: 'sc',
    name: 'Security Concepts',
    shortName: 'Security Concepts',
    examStage: 'ccee',
    description: 'Web application security, security management & assessment, network & credential security, malware defense, and Android/mobile security.',
    durationHours: 120,
    topicCount: 49,
    icon: 'ShieldCheck',
    accentColor: 'border-teal-500/30 text-teal-600 dark:text-teal-400 bg-teal-500/10',
    contentStatus: 'available',
    subjectMapping: ['security-concepts'],
    categories: [
      {
        id: 'sc-web-security',
        name: 'Web Application Security',
        shortTitle: 'Web Security',
        description: 'HTTP & identity, injection & input boundaries, threat modelling, review tools, and OWASP-style application defenses.',
        icon: 'ShieldCheck',
        topicNames: ['Web application security'],
      },
      {
        id: 'sc-mgmt-network',
        name: 'Security Management, Assessment & Network Security',
        shortTitle: 'Mgmt & Network',
        description: 'Security objectives, risk management, authorized assessment lifecycle, public info/metadata, network reports, and credential incidents.',
        icon: 'Network',
        topicNames: [
          'Security management and assessment',
          'Network and credential security',
        ],
      },
      {
        id: 'sc-defense-mobile',
        name: 'Malware Defense, Analysis & Mobile Security',
        shortTitle: 'Defense & Mobile',
        description: 'Malware roles, endpoint recovery, traffic analysis, infrastructure protection, AI review, and Android/APK application security.',
        icon: 'ShieldAlert',
        topicNames: [
          'Malware and infrastructure defense',
          'Assessment and malware analysis',
          'Android and mobile security',
        ],
      },
    ],
    order: 2,
  },
  {
    id: 'cyber-forensics',
    slug: 'cf',
    name: 'Cyber Forensics',
    shortName: 'Cyber Forensics',
    examStage: 'ccee',
    description: 'Incident response, chain of custody, forensic duplication, hexadecimal & file examination, Windows/DOS scene processing, lab quality, and live Linux/mobile artifacts.',
    durationHours: 60,
    topicCount: 4,
    icon: 'Search',
    accentColor: 'border-rose-500/30 text-rose-600 dark:text-rose-400 bg-rose-500/10',
    contentStatus: 'available',
    subjectMapping: ['cyber-forensics'],
    categories: [
      {
        id: 'cf-ir-evidence',
        name: 'Incident Response & Evidence Handling',
        shortTitle: 'IR & Evidence',
        description: 'Investigation goals, incident response planning, chain of custody, and forensic duplication.',
        icon: 'ShieldCheck',
        topicNames: ['Incident response and evidence handling'],
      },
      {
        id: 'cf-hex-files',
        name: 'Hexadecimal & File Examination',
        shortTitle: 'Hex & Files',
        description: 'Hexadecimal notation, bit-level interpretation, file examination, encodings, and cryptographic hashes.',
        icon: 'Search',
        topicNames: ['Hexadecimal and file examination'],
      },
      {
        id: 'cf-scene-tools',
        name: 'Scene Processing, Lab Quality & Live Artifacts',
        shortTitle: 'Scene & Live Tools',
        description: 'Windows/DOS scene processing, laboratory quality & privacy, forensic working copies, and live Linux/mobile artifacts.',
        icon: 'Terminal',
        topicNames: [
          'Scene processing, quality and privacy',
          'Forensic tools and live artifacts',
        ],
      },
    ],
    order: 3,
  },
  {
    id: 'public-key-infrastructure',
    slug: 'pki',
    name: 'Public Key Infrastructure',
    shortName: 'PKI',
    examStage: 'ccee',
    description: 'Information security & cryptography, hashes & signatures, certificate trust, Aadhaar eSign, PKCS formats, TLS & email security, and OpenSSL intranet PKI.',
    durationHours: 60,
    topicCount: 13,
    icon: 'Key',
    accentColor: 'border-cyan-500/30 text-cyan-600 dark:text-cyan-400 bg-cyan-500/10',
    contentStatus: 'available',
    subjectMapping: ['pki'],
    categories: [
      {
        id: 'pki-crypto-trust',
        name: 'Cryptography & Certificate Trust',
        shortTitle: 'Crypto & Trust',
        description: 'Windows file protection, cipher families, key establishment, hashes, signatures, CA issuance, and revocation.',
        icon: 'Key',
        topicNames: [
          'Information security and cryptography',
          'Authenticity and certificate trust',
        ],
      },
      {
        id: 'pki-signing-standards',
        name: 'Signing Workflows & PKCS Standards',
        shortTitle: 'Signing & PKCS',
        description: 'Aadhaar eSign, timestamps, document signing workflows, PKCS formats, and cryptographic modules.',
        icon: 'FileText',
        topicNames: ['Signing workflows and standards'],
      },
      {
        id: 'pki-identity-intranet',
        name: 'Identity, Secure Comms & Intranet PKI',
        shortTitle: 'TLS & Intranet PKI',
        description: 'Authentication architecture, TLS, end-to-end email security, OpenSSL/Apache intranet trust, directories, and blockchain.',
        icon: 'Layers',
        topicNames: [
          'Identity and secure communication',
          'Intranet PKI, directories and electronic records',
        ],
      },
    ],
    order: 4,
  },
  {
    id: 'network-defense-countermeasures',
    slug: 'ndc',
    name: 'Network Defense & Countermeasures',
    shortName: 'NDC',
    examStage: 'ccee',
    description: 'Security fundamentals, firewall design, Linux gateways, packet capture, VPN architecture, IDS/IPS detection, SIEM/Wazuh, Nagios, and SOC operations.',
    durationHours: 90,
    topicCount: 12,
    icon: 'ShieldAlert',
    accentColor: 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',
    contentStatus: 'available',
    subjectMapping: ['ndc'],
    categories: [
      {
        id: 'ndc-firewalls-gateways',
        name: 'Firewall Design & Linux Gateways',
        shortTitle: 'Firewalls & Gateways',
        description: 'Security objectives, firewall architecture, Netfilter routing, advanced Linux controls, packet capture, proxies, and UTM.',
        icon: 'ShieldAlert',
        topicNames: [
          'Security fundamentals and firewall design',
          'Linux gateways and traffic analysis',
        ],
      },
      {
        id: 'ndc-vpn',
        name: 'VPN Architecture & Operations',
        shortTitle: 'VPN Operations',
        description: 'VPN topologies, OpenVPN and pfSense diagnostics, IPsec modes, and tunnel routing.',
        icon: 'Network',
        topicNames: ['VPN architecture and operations'],
      },
      {
        id: 'ndc-detection-soc',
        name: 'Detection, Resilience & SOC Response',
        shortTitle: 'IDS/IPS & SOC',
        description: 'IDS/IPS architecture, threat hunting, packet analysis, service resilience, Wazuh/SIEM, Nagios monitoring, and SOC response.',
        icon: 'Terminal',
        topicNames: [
          'Detection and network resilience',
          'Monitoring and SOC response',
        ],
      },
    ],
    order: 5,
  },
];

// ─── Helper Functions ────────────────────────────────────────

/** Get all modules for a given exam stage, sorted by order */
export function getModulesByStage(stage: ExamStage): ModuleDefinition[] {
  return MODULE_REGISTRY
    .filter((m) => m.examStage === stage)
    .sort((a, b) => a.order - b.order);
}

/** Get a single module by its stable ID */
export function getModuleById(id: string): ModuleDefinition | undefined {
  return MODULE_REGISTRY.find((m) => m.id === id);
}

/** Get a single module by its URL slug or ID */
export function getModuleBySlug(slug: string): ModuleDefinition | undefined {
  return MODULE_REGISTRY.find((m) => m.slug === slug || m.id === slug);
}

/** Check if a module has any content ready */
export function isModuleAvailable(id: string): boolean {
  const mod = getModuleById(id);
  return mod ? mod.contentStatus === 'available' || mod.contentStatus === 'partial' : false;
}

/** Get all available modules across all stages */
export function getAvailableModules(): ModuleDefinition[] {
  return MODULE_REGISTRY.filter((m) => m.contentStatus !== 'coming_soon');
}

/** Map a question's subject field to its parent module */
export function getModuleForSubject(subject: string): ModuleDefinition | undefined {
  return MODULE_REGISTRY.find((m) => m.subjectMapping.includes(subject));
}

/** Get explicitly configured categories for a module by its ID or slug */
export function getModuleCategories(idOrSlug: string): ModuleCategoryDefinition[] {
  const mod = MODULE_REGISTRY.find((m) => m.id === idOrSlug || m.slug === idOrSlug);
  return mod?.categories || [];
}

