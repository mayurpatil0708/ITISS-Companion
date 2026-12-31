/**
 * ITISS Companion — Central Application Configuration
 *
 * All branding, identity, and top-level settings are defined here.
 * Change the name/tagline in one place to update the entire application.
 */

export interface AppConfig {
  /** Full product name */
  name: string;
  /** Short brand name */
  shortName: string;
  /** Product tagline */
  tagline: string;
  /** Extended description */
  description: string;
  /** Application version */
  version: string;
  /** Course name */
  courseName: string;
  /** Default passing threshold for practice mode (%) */
  defaultPassingThreshold: number;
  /** Subject definitions — maps to question bank subject fields */
  subjects: Record<string, SubjectConfig>;
}

export interface SubjectConfig {
  id: string;
  name: string;
  shortTitle: string;
  description: string;
  icon: string;
  badgeColor: string;
  stage: 'cmce' | 'ccee';
  moduleSlug: string;
  origin: 'verified_cmce' | 'syllabus_practice';
  paperCode?: 'ITISS05' | 'ITISS06' | 'ITISS07';
  accentClass?: string;
  borderTopClass?: string;
  chartColor?: string;
  aliases?: string[];
}

export const APP_CONFIG: AppConfig = {
  name: 'ITISS Companion',
  shortName: 'ITISS',
  tagline: 'Your Complete PGCP-ITISS Preparation Hub',
  description: 'One platform for CMCE and CCEE preparation — study materials, technical notes, practical guides, useful resources, MCQs, mock tests, revision, and exam readiness.',
  version: '3.1.0',
  courseName: 'PGCP-ITISS at CDAC',
  defaultPassingThreshold: 70,
  subjects: {
    // ── CMCE Subjects ──────────────────────────────────────
    cosa: {
      id: 'cosa',
      name: 'Concepts of Operating System and Administration',
      shortTitle: 'COSA',
      description: 'Linux process architecture, storage, LVM, systemd, Windows Server 2022 AD DS, Group Policy, PowerShell, and Hyper-V.',
      icon: 'Monitor',
      badgeColor: 'border-indigo-500/30 text-indigo-400 bg-indigo-500/10',
      stage: 'cmce',
      moduleSlug: 'cosa',
      origin: 'verified_cmce',
      accentClass: 'text-indigo-500 dark:text-indigo-400',
      borderTopClass: 'border-t-indigo-500',
      chartColor: '#6366f1',
      aliases: ['linux', 'windows', 'cross_platform'],
    },
    'fundamental-computer-networks': {
      id: 'fundamental-computer-networks',
      name: 'Fundamental of Computer Networks',
      shortTitle: 'Networks',
      description: 'OSI & TCP/IP models, IP addressing & subnetting, routing protocols (RIP, OSPF, BGP), VLANs, switching, and network security.',
      icon: 'Network',
      badgeColor: 'border-blue-500/30 text-blue-400 bg-blue-500/10',
      stage: 'cmce',
      moduleSlug: 'fcn',
      origin: 'verified_cmce',
      accentClass: 'text-blue-500 dark:text-blue-400',
      borderTopClass: 'border-t-blue-500',
      chartColor: '#3b82f6',
      aliases: ['fcn'],
    },
    'programming-concepts': {
      id: 'programming-concepts',
      name: 'Advanced Programming Concepts',
      shortTitle: 'Programming',
      description: 'Relational database modeling with MySQL, SQL DDL/DML, queries, normalization, ACID transactions, Python core syntax, data structures, OOP principles, regular expressions, system administration scripting, socket programming, and exploit fundamentals.',
      icon: 'Code2',
      badgeColor: 'border-violet-500/30 text-violet-400 bg-violet-500/10',
      stage: 'cmce',
      moduleSlug: 'pc',
      origin: 'verified_cmce',
      accentClass: 'text-violet-500 dark:text-violet-400',
      borderTopClass: 'border-t-violet-500',
      chartColor: '#8b5cf6',
      aliases: ['pc'],
    },
    'it-infrastructure-devops': {
      id: 'it-infrastructure-devops',
      name: 'IT Infrastructure Management & DevOps',
      shortTitle: 'Infra & DevOps',
      description: 'ITIL v3/4 lifecycle, Docker containerization, Kubernetes, Jenkins CI/CD, Ansible automation, and AWS cloud architecture.',
      icon: 'Cloud',
      badgeColor: 'border-sky-500/30 text-sky-400 bg-sky-500/10',
      stage: 'cmce',
      moduleSlug: 'itid',
      origin: 'verified_cmce',
      accentClass: 'text-sky-500 dark:text-sky-400',
      borderTopClass: 'border-t-sky-500',
      chartColor: '#0ea5e9',
      aliases: ['itid', 'iimd'],
    },
    linux: {
      id: 'linux',
      name: 'Linux & Operating Systems',
      shortTitle: 'Linux & OS',
      description: 'Process management, ELF headers, storage, LVM, systemd, bash I/O, networking, and enterprise services.',
      icon: 'Terminal',
      badgeColor: 'border-indigo-500/30 text-indigo-400 bg-indigo-500/10',
      stage: 'cmce',
      moduleSlug: 'cosa',
      origin: 'verified_cmce',
      accentClass: 'text-indigo-500 dark:text-indigo-400',
      chartColor: '#6366f1',
    },
    windows: {
      id: 'windows',
      name: 'Windows Server Administration',
      shortTitle: 'Windows Server',
      description: 'Active Directory DS, FSMO roles, Group Policy, PowerShell, Hyper-V, WSUS, DNS, and failover clustering.',
      icon: 'Server',
      badgeColor: 'border-cyan-500/30 text-cyan-400 bg-cyan-500/10',
      stage: 'cmce',
      moduleSlug: 'cosa',
      origin: 'verified_cmce',
      accentClass: 'text-cyan-600 dark:text-cyan-400',
      chartColor: '#06b6d4',
    },
    cross_platform: {
      id: 'cross_platform',
      name: 'Windows & Linux Cross-platform',
      shortTitle: 'Cross-platform',
      description: 'Active Directory realm joining, SSSD, Kerberos, Samba/NFS interop, Apache/IIS, and hybrid administration.',
      icon: 'Layers',
      badgeColor: 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10',
      stage: 'cmce',
      moduleSlug: 'cosa',
      origin: 'verified_cmce',
      accentClass: 'text-emerald-600 dark:text-emerald-400',
      chartColor: '#10b981',
    },

    // ── CCEE Subjects (PGCP-ITISS August 2026) ──────────────
    ndc: {
      id: 'ndc',
      name: 'Network Defense & Countermeasures',
      shortTitle: 'NDC',
      description: 'Security fundamentals, firewall architectures, Linux gateways, VPN operations, IDS/IPS detection, SIEM/Wazuh, Nagios, and SOC response.',
      icon: 'ShieldAlert',
      badgeColor: 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',
      stage: 'ccee',
      moduleSlug: 'ndc',
      origin: 'syllabus_practice',
      paperCode: 'ITISS05',
      accentClass: 'text-emerald-600 dark:text-emerald-400',
      borderTopClass: 'border-t-emerald-500',
      chartColor: '#10b981',
    },
    'compliance-audit': {
      id: 'compliance-audit',
      name: 'Compliance Audit',
      shortTitle: 'Compliance Audit',
      description: 'Audit principles and phases, NIST CSF, GDPR, ISO/IEC 27000 family, financial controls, HIPAA/PCI DSS, CIS safeguards, and Indian legislation.',
      icon: 'ClipboardCheck',
      badgeColor: 'border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10',
      stage: 'ccee',
      moduleSlug: 'ca',
      origin: 'syllabus_practice',
      paperCode: 'ITISS05',
      accentClass: 'text-amber-600 dark:text-amber-400',
      borderTopClass: 'border-t-amber-500',
      chartColor: '#f59e0b',
    },
    'security-concepts': {
      id: 'security-concepts',
      name: 'Security Concepts',
      shortTitle: 'Security Concepts',
      description: 'Web application security, security management & assessment, network & credential security, malware defense, and Android/mobile security.',
      icon: 'ShieldCheck',
      badgeColor: 'border-teal-500/30 text-teal-600 dark:text-teal-400 bg-teal-500/10',
      stage: 'ccee',
      moduleSlug: 'sc',
      origin: 'syllabus_practice',
      paperCode: 'ITISS06',
      accentClass: 'text-teal-600 dark:text-teal-400',
      borderTopClass: 'border-t-teal-500',
      chartColor: '#14b8a6',
    },
    'cyber-forensics': {
      id: 'cyber-forensics',
      name: 'Cyber Forensics',
      shortTitle: 'Cyber Forensics',
      description: 'Incident response & evidence handling, hexadecimal & file examination, scene processing, lab quality, forensic tools, and live Linux/mobile artifacts.',
      icon: 'Search',
      badgeColor: 'border-rose-500/30 text-rose-600 dark:text-rose-400 bg-rose-500/10',
      stage: 'ccee',
      moduleSlug: 'cf',
      origin: 'syllabus_practice',
      paperCode: 'ITISS07',
      accentClass: 'text-rose-600 dark:text-rose-400',
      borderTopClass: 'border-t-rose-500',
      chartColor: '#f43f5e',
    },
    pki: {
      id: 'pki',
      name: 'Public Key Infrastructure',
      shortTitle: 'PKI',
      description: 'Information security & cryptography, hashes & signatures, certificate trust, Aadhaar eSign, PKCS formats, TLS/email security, and OpenSSL intranet PKI.',
      icon: 'Key',
      badgeColor: 'border-cyan-500/30 text-cyan-600 dark:text-cyan-400 bg-cyan-500/10',
      stage: 'ccee',
      moduleSlug: 'pki',
      origin: 'syllabus_practice',
      paperCode: 'ITISS07',
      accentClass: 'text-cyan-600 dark:text-cyan-400',
      borderTopClass: 'border-t-cyan-500',
      chartColor: '#06b6d4',
    },
  },
};
