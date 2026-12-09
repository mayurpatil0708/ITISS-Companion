#!/usr/bin/env python3
"""Generate authoritative structured JSON syllabus reference model for CMCE modules.

Extracted directly from 'PGCP-ITISS Syllabus and Evaluation Guidelines Aug 2026.pdf'.
"""
import json
from pathlib import Path

def generate_model():
    model = {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        "document": {
            "title": "PGCP-ITISS Syllabus and Evaluation Guidelines Aug 2026",
            "filename": "PGCP-ITISS Syllabus and Evaluation Guidelines Aug 2026.pdf",
            "issuingAuthority": "ACTS, Pune (C-DAC)",
            "course": "Post Graduate Certificate Programme in IT Infrastructure, Systems and Security (PGCP-ITISS)",
            "batch": "August 2026",
            "examination": "Centralised Mid-Course Examination (CMCE)",
            "totalExamModules": 4,
            "totalDurationHours": 540,
            "totalExaminationMarks": 400,
            "totalQuestionsInCE": 160
        },
        "modules": [
            {
                "moduleId": "ITISS01",
                "officialTitle": "Fundamentals of Computer Networks",
                "normalizedTitle": "Fundamentals of Computer Networks",
                "shortCode": "FCN",
                "examStage": "CMCE",
                "pageRange": {"start": 2, "end": 5},
                "duration": {
                    "totalHours": 120,
                    "theoryHours": 40,
                    "labHoursOfficial": 40,
                    "selfLearningHours": 40,
                    "marksDistributionTableLabHours": 80
                },
                "evaluation": {
                    "theoryExamPercent": 40,
                    "labExamPercent": 40,
                    "internalAssessmentPercent": 20,
                    "questionsInCE": 40,
                    "ceMarks": 40,
                    "labMarks": 40,
                    "iaMarks": 20,
                    "totalMarks": 100
                },
                "objective": "To introduce the student to fundamentals of computers and networks",
                "courseMaterial": {
                    "textbooks": [
                        "Data Communications and Networking, Behrouz A. Forouzan, McGraw Hill"
                    ],
                    "referenceBooks": []
                },
                "sessions": [
                    {
                        "sessionId": "CMCE-FCN-S01-02",
                        "sessionNumber": "Sessions 1 & 2",
                        "hours": {"theory": 4, "lab": 4, "selfLearning": 4},
                        "sourcePage": 2,
                        "theoryTopics": [
                            {"topicId": "FCN-T-01-01", "name": "Internetworking"},
                            {"topicId": "FCN-T-01-02", "name": "OSI model"},
                            {"topicId": "FCN-T-01-03", "name": "Ethernet"},
                            {"topicId": "FCN-T-01-04", "name": "Wireless Networking"}
                        ],
                        "labTasks": [
                            {"taskId": "FCN-L-01-01", "description": "Difference between UTP & STP", "toolsAndTech": ["UTP", "STP", "Cabling"]},
                            {"taskId": "FCN-L-01-02", "description": "Write categories of cables", "toolsAndTech": ["CAT3", "CAT5", "CAT5e", "CAT6", "CAT6a", "CAT7"]},
                            {"taskId": "FCN-L-01-03", "description": "e in CAT5e", "toolsAndTech": ["CAT5e specifications", "Enhanced bandwidth 100MHz-350MHz"]}
                        ]
                    },
                    {
                        "sessionId": "CMCE-FCN-S03",
                        "sessionNumber": "Session 3",
                        "hours": {"theory": 2, "lab": 2, "selfLearning": 2},
                        "sourcePage": 2,
                        "theoryTopics": [
                            {"topicId": "FCN-T-03-01", "name": "Internet Protocol"},
                            {"topicId": "FCN-T-03-02", "name": "TCP/IP model"}
                        ],
                        "labTasks": [
                            {"taskId": "FCN-L-03-01", "description": "IP", "toolsAndTech": ["IPv4", "IPv6"]},
                            {"taskId": "FCN-L-03-02", "description": "TCP/IP Model", "toolsAndTech": ["TCP/IP 4-layer / 5-layer architecture"]},
                            {"taskId": "FCN-L-03-03", "description": "Write a difference between TCP & UDP", "toolsAndTech": ["TCP", "UDP", "Handshake", "Reliability"]}
                        ]
                    },
                    {
                        "sessionId": "CMCE-FCN-S04-05",
                        "sessionNumber": "Sessions 4 & 5",
                        "hours": {"theory": 4, "lab": 4, "selfLearning": 4},
                        "sourcePage": 2,
                        "theoryTopics": [
                            {"topicId": "FCN-T-04-01", "name": "IP Subnetting & variable Length Subnet Masking"}
                        ],
                        "labTasks": [
                            {"taskId": "FCN-L-04-01", "description": "Subnetting", "toolsAndTech": ["Subnet mask", "CIDR"]},
                            {
                                "taskId": "FCN-L-04-02",
                                "description": "Determine the network and host part of 192.168.5.85 /24, 10.128.240.50/30 address",
                                "parameters": {"addresses": ["192.168.5.85 /24", "10.128.240.50/30"]}
                            },
                            {
                                "taskId": "FCN-L-04-03",
                                "description": "Divide the network as per following requirement 192.168.1.0/24: a) Subnet 1 =28 hosts, b) Subnet 2 =52 hosts, c) Subnet 3 =15 hosts, d) Subnet 4 = 5 hosts",
                                "parameters": {
                                    "baseNetwork": "192.168.1.0/24",
                                    "subnets": [
                                        {"subnet": 1, "hosts": 28},
                                        {"subnet": 2, "hosts": 52},
                                        {"subnet": 3, "hosts": 15},
                                        {"subnet": 4, "hosts": 5}
                                    ]
                                }
                            }
                        ]
                    },
                    {
                        "sessionId": "CMCE-FCN-S06",
                        "sessionNumber": "Session 6",
                        "hours": {"theory": 2, "lab": 2, "selfLearning": 2},
                        "sourcePage": 3,
                        "theoryTopics": [
                            {"topicId": "FCN-T-06-01", "name": "Router IOS & Security Device Manager"}
                        ],
                        "labTasks": [
                            {
                                "taskId": "FCN-L-06-01",
                                "description": "Subnet the Class C IP Address 195.1.1.0 So that you have 10 subnets each with a maximum 12 hosts on each subnet. List the Address on host 1 on subnet 0,1,2,3,10",
                                "parameters": {
                                    "network": "195.1.1.0",
                                    "requiredSubnets": 10,
                                    "maxHostsPerSubnet": 12,
                                    "targetHostIndex": 1,
                                    "targetSubnets": [0, 1, 2, 3, 10]
                                }
                            },
                            {
                                "taskId": "FCN-L-06-02",
                                "description": "Divide the network to find 500 hosts in each subnet 152.152.0.0 /16",
                                "parameters": {"network": "152.152.0.0 /16", "hostsPerSubnet": 500}
                            }
                        ]
                    },
                    {
                        "sessionId": "CMCE-FCN-S07",
                        "sessionNumber": "Session 7",
                        "hours": {"theory": 2, "lab": 2, "selfLearning": 2},
                        "sourcePage": 3,
                        "theoryTopics": [
                            {"topicId": "FCN-T-07-01", "name": "Managing an Internetworking Router"}
                        ],
                        "labTasks": [
                            {
                                "taskId": "FCN-L-07-01",
                                "description": "Working with Router Booting, configuration registers, Router IOS, Telnet, Resolving Hostname, Debugging",
                                "toolsAndTech": ["Cisco IOS", "ROMMON", "config-register", "telnet", "debug commands", "hostname resolution"]
                            }
                        ]
                    },
                    {
                        "sessionId": "CMCE-FCN-S08",
                        "sessionNumber": "Session 8",
                        "hours": {"theory": 2, "lab": 2, "selfLearning": 2},
                        "sourcePage": 3,
                        "theoryTopics": [
                            {"topicId": "FCN-T-08-01", "name": "Static Routing"},
                            {"topicId": "FCN-T-08-02", "name": "Dynamic Routing"},
                            {"topicId": "FCN-T-08-03", "name": "Routing Protocols"}
                        ],
                        "labTasks": [
                            {"taskId": "FCN-L-08-01", "description": "Dynamic Routing"},
                            {"taskId": "FCN-L-08-02", "description": "Static Routing"},
                            {"taskId": "FCN-L-08-03", "description": "Routing Protocols"}
                        ]
                    },
                    {
                        "sessionId": "CMCE-FCN-S09-10",
                        "sessionNumber": "Sessions 9 & 10",
                        "hours": {"theory": 4, "lab": 6, "selfLearning": 4},
                        "sourcePage": 3,
                        "theoryTopics": [
                            {"topicId": "FCN-T-09-01", "name": "Implementing of Routing Protocols"}
                        ],
                        "labTasks": [
                            {
                                "taskId": "FCN-L-09-01",
                                "description": "Implementation of Static Routing, RIP, IGRP, EIGRP, OSPF",
                                "toolsAndTech": ["Static Route", "RIP v1/v2", "IGRP", "EIGRP", "OSPF single-area"]
                            }
                        ]
                    },
                    {
                        "sessionId": "CMCE-FCN-S11",
                        "sessionNumber": "Session 11",
                        "hours": {"theory": 2, "lab": 2, "selfLearning": 2},
                        "sourcePage": 3,
                        "theoryTopics": [
                            {"topicId": "FCN-T-11-01", "name": "Layer 2 switching"},
                            {"topicId": "FCN-T-11-02", "name": "Spanning Tree Protocol (STP)"},
                            {"topicId": "FCN-T-11-03", "name": "Write types of Spanning Tree Protocol (STP)."},
                            {"topicId": "FCN-T-11-04", "name": "priority number of Spanning Tree Protocol (STP)"}
                        ],
                        "labTasks": [
                            {"taskId": "FCN-L-11-01", "description": "Configuration of switch, STP", "toolsAndTech": ["Cisco Catalyst Switch", "STP 802.1D"]},
                            {
                                "taskId": "FCN-L-11-02",
                                "description": "Create the following topology for STP and configure a specific switch as root bridge by changing priority number",
                                "toolsAndTech": ["spanning-tree vlan priority", "root primary", "root secondary"]
                            },
                            {"taskId": "FCN-L-11-03", "description": "disable Spanning Tree Protocol (STP)"}
                        ]
                    },
                    {
                        "sessionId": "CMCE-FCN-S12",
                        "sessionNumber": "Session 12",
                        "hours": {"theory": 2, "lab": 2, "selfLearning": 2},
                        "sourcePage": 4,
                        "theoryTopics": [
                            {"topicId": "FCN-T-12-01", "name": "Virtual LANs"},
                            {"topicId": "FCN-T-12-02", "name": "Inter-VLAN"}
                        ],
                        "labTasks": [
                            {
                                "taskId": "FCN-L-12-01",
                                "description": "Configure, verify, and troubleshoot VLANs (normal/extended range) spanning multiple switches, inter-VLAN routing",
                                "toolsAndTech": ["802.1Q trunking", "Router-on-a-stick", "SVI"]
                            },
                            {
                                "taskId": "FCN-L-12-02",
                                "description": "Create following topology where Switch 1 is Server mode and switch 2,3,4,5 are client mode. Use network 192.168.10.0 /24: Transfer the VLAN info from server to all clients, Assign VLAN as mention in the topology, PC’s in having same VLAN should ping each other",
                                "parameters": {
                                    "serverModeSwitch": "Switch 1",
                                    "clientModeSwitches": ["Switch 2", "Switch 3", "Switch 4", "Switch 5"],
                                    "network": "192.168.10.0 /24",
                                    "protocol": "VTP (VLAN Trunking Protocol)"
                                }
                            },
                            {
                                "taskId": "FCN-L-12-03",
                                "description": "Create following topology where Switch 1 is Server mode and switch 2,4, are client mode. Use network 192.168.1.0 /24: Transfer the VLAN info from server to all clients, Assign VLAN as mention in the topology, PC’s in having same VLAN should ping each other, Configured switch 3 in transfer mode and transfer VLAN info to switch 4",
                                "parameters": {
                                    "serverModeSwitch": "Switch 1",
                                    "clientModeSwitches": ["Switch 2", "Switch 4"],
                                    "transparentModeSwitch": "Switch 3 (source writes 'transfer mode' meaning transparent mode)",
                                    "network": "192.168.1.0 /24"
                                }
                            }
                        ]
                    },
                    {
                        "sessionId": "CMCE-FCN-S13-14",
                        "sessionNumber": "Sessions 13 & 14",
                        "hours": {"theory": 4, "lab": 4, "selfLearning": 4},
                        "sourcePage": 4,
                        "theoryTopics": [
                            {"topicId": "FCN-T-13-01", "name": "Infrastructure Security"},
                            {"topicId": "FCN-T-13-02", "name": "ACL"},
                            {"topicId": "FCN-T-13-03", "name": "TACACS+"},
                            {"topicId": "FCN-T-13-04", "name": "RADIUS"}
                        ],
                        "labTasks": [
                            {
                                "taskId": "FCN-L-13-01",
                                "description": "Configure, verify, and troubleshoot port security, describe common access layer threat mitigation, Configure, verify, and troubleshoot IPv4 and IPv6 access list for traffic filtering techniques",
                                "toolsAndTech": ["switchport port-security", "Standard/Extended ACL", "IPv6 access-list"]
                            },
                            {
                                "taskId": "FCN-L-13-02",
                                "description": "Verify ACLs using the APIC-EM Path Trace ACL analysis tool",
                                "toolsAndTech": ["APIC-EM", "Path Trace"]
                            },
                            {
                                "taskId": "FCN-L-13-03",
                                "description": "Configure, verify, and troubleshoot basic device hardening",
                                "toolsAndTech": ["SSH", "Banner MOTD", "Service password-encryption", "Console/VTY password"]
                            },
                            {
                                "taskId": "FCN-L-13-04",
                                "description": "Describe device security using AAA with TACACS+ and RADIUS",
                                "toolsAndTech": ["AAA", "TACACS+", "RADIUS"]
                            }
                        ]
                    },
                    {
                        "sessionId": "CMCE-FCN-S15-16",
                        "sessionNumber": "Sessions 15 & 16",
                        "hours": {"theory": 4, "lab": 4, "selfLearning": 4},
                        "sourcePage": 4,
                        "theoryTopics": [
                            {"topicId": "FCN-T-15-01", "name": "NAT"},
                            {"topicId": "FCN-T-15-02", "name": "IPV6"}
                        ],
                        "labTasks": [
                            {
                                "taskId": "FCN-L-15-01",
                                "description": "NAT configuration, Configuring Routers with IPv6",
                                "toolsAndTech": ["Static NAT", "Dynamic NAT", "PAT / Overload", "IPv6 unicast-routing"]
                            }
                        ]
                    },
                    {
                        "sessionId": "CMCE-FCN-S17",
                        "sessionNumber": "Session 17",
                        "hours": {"theory": 2, "lab": 2, "selfLearning": 2},
                        "sourcePage": 5,
                        "theoryTopics": [
                            {"topicId": "FCN-T-17-01", "name": "WAN Technologies"},
                            {"topicId": "FCN-T-17-02", "name": "PPP & MLPPP"},
                            {"topicId": "FCN-T-17-03", "name": "PPPoE"}
                        ],
                        "labTasks": [
                            {
                                "taskId": "FCN-L-17-01",
                                "description": "Configure and verify PPP and MLPPP on WAN interfaces using local authentication",
                                "toolsAndTech": ["PPP", "MLPPP", "CHAP", "PAP"]
                            },
                            {
                                "taskId": "FCN-L-17-02",
                                "description": "Configure, verify, and troubleshoot PPPoE client-side interfaces using local authentication, Configure, verify, and troubleshoot GRE tunnel connectivity",
                                "toolsAndTech": ["PPPoE", "GRE Tunnel"]
                            },
                            {
                                "taskId": "FCN-L-17-03",
                                "description": "Configure and verify single-homed branch connectivity using eBGP IPv4 (limited to peering and route advertisement using Network command only)",
                                "toolsAndTech": ["eBGP", "BGP peering", "network command"]
                            }
                        ]
                    },
                    {
                        "sessionId": "CMCE-FCN-S18",
                        "sessionNumber": "Session 18",
                        "hours": {"theory": 2, "lab": 0, "selfLearning": 2},
                        "sourcePage": 5,
                        "theoryTopics": [
                            {"topicId": "FCN-T-18-01", "name": "Introduction to SDN"},
                            {"topicId": "FCN-T-18-02", "name": "Overview and Architecture of SDN"},
                            {"topicId": "FCN-T-18-03", "name": "Control plane vs data plane"},
                            {"topicId": "FCN-T-18-04", "name": "Scalability (Data Centres, Service provider networks, ISP Automation)"},
                            {"topicId": "FCN-T-18-05", "name": "Reliability (QoS, and Service Availability)"},
                            {"topicId": "FCN-T-18-06", "name": "Consistency (Configuration management, and Access Control Violations)"},
                            {"topicId": "FCN-T-18-07", "name": "Opportunities and Challenges"}
                        ],
                        "labTasks": []
                    },
                    {
                        "sessionId": "CMCE-FCN-S19",
                        "sessionNumber": "Session 19",
                        "hours": {"theory": 2, "lab": 0, "selfLearning": 2},
                        "sourcePage": 5,
                        "theoryTopics": [
                            {"topicId": "FCN-T-19-01", "name": "Virtual networking"},
                            {"topicId": "FCN-T-19-02", "name": "Virtual Switches"},
                            {"topicId": "FCN-T-19-03", "name": "Use-cases (Network Access Control, Virtual Customer Edge, Datacentre Optimization)"}
                        ],
                        "labTasks": []
                    },
                    {
                        "sessionId": "CMCE-FCN-S20",
                        "sessionNumber": "Session 20",
                        "hours": {"theory": 2, "lab": 4, "selfLearning": 2},
                        "sourcePage": 5,
                        "theoryTopics": [
                            {"topicId": "FCN-T-20-01", "name": "Introduction to Mininet"},
                            {"topicId": "FCN-T-20-02", "name": "SDN Simulation"}
                        ],
                        "labTasks": [
                            {"taskId": "FCN-L-20-01", "description": "Installing Mininet", "toolsAndTech": ["Mininet", "Linux VM"]},
                            {"taskId": "FCN-L-20-02", "description": "Create Linear Topology", "toolsAndTech": ["mn --topo linear"]},
                            {"taskId": "FCN-L-20-03", "description": "Create Tree Topology", "toolsAndTech": ["mn --topo tree"]},
                            {"taskId": "FCN-L-20-04", "description": "Ping Test", "toolsAndTech": ["pingall", "iperf"]}
                        ]
                    }
                ]
            },
            {
                "moduleId": "ITISS02",
                "officialTitle": "Concept of Operating Systems and Administration",
                "normalizedTitle": "Concepts of Operating System and Administration",
                "shortCode": "COSA",
                "examStage": "CMCE",
                "pageRange": {"start": 6, "end": 13},
                "duration": {
                    "totalHours": 210,
                    "theoryHours": 90,
                    "labHoursOfficial": 90,
                    "selfLearningHours": 30,
                    "marksDistributionTableLabHours": 120
                },
                "evaluation": {
                    "theoryExamPercent": 40,
                    "labExamPercent": 40,
                    "internalAssessmentPercent": 20,
                    "questionsInCE": 40,
                    "ceMarks": 40,
                    "labMarks": 40,
                    "iaMarks": 20,
                    "totalMarks": 100
                },
                "objective": "To introduce the student to concepts of Operating Systems & Administration.",
                "courseMaterial": {
                    "textbooks": [
                        "Linux All-In-One for Dummies, by Emmett Dulaney (Wiley)"
                    ],
                    "referenceBooks": [
                        "Windows Server 2016 R2 by Brian Svidergol, Vladimir Meloski",
                        "Windows Server 2022 Administration Fundamentals by Bekim Dauti"
                    ]
                },
                "sections": [
                    {
                        "sectionId": "COSA-WIN",
                        "title": "Windows Operating System and Security Issue",
                        "hours": {"total": 95, "theory": 40, "lab": 40, "selfLearning": 15},
                        "sessions": [
                            {
                                "sessionId": "CMCE-COSA-WIN-S01-02",
                                "sessionNumber": "Sessions 1 & 2",
                                "hours": {"theory": 4, "lab": 4, "selfLearning": 0},
                                "sourcePage": 6,
                                "theoryTopics": [
                                    {"topicId": "COSA-WIN-T-01-01", "name": "Overview of windows operating system"},
                                    {"topicId": "COSA-WIN-T-01-02", "name": "Installation of windows operating system (Windows Server 2019 or 2022)"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-WIN-L-01-01", "description": "Install, upgrade, and migrate servers and workloads"},
                                    {"taskId": "COSA-WIN-L-01-02", "description": "Create, manage, and maintain images for deployment", "toolsAndTech": ["DISM", "WIM"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-WIN-S03",
                                "sessionNumber": "Session 3",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 3},
                                "sourcePage": 6,
                                "theoryTopics": [
                                    {"topicId": "COSA-WIN-T-03-01", "name": "Concept of Windows Server Backup (WSB)"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-WIN-L-03-01", "description": "Implement Windows Server Backup (WSB): How system state backup could help recover AD", "toolsAndTech": ["wbadmin", "System State Backup", "AD DS recovery"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-WIN-S04-05",
                                "sessionNumber": "Sessions 4 & 5",
                                "hours": {"theory": 4, "lab": 4, "selfLearning": 0},
                                "sourcePage": 6,
                                "theoryTopics": [
                                    {"topicId": "COSA-WIN-T-04-01", "name": "Implementation, planning and maintaining of active directory infrastructure"},
                                    {"topicId": "COSA-WIN-T-04-02", "name": "Active Directory Domain Services (ADDS)"},
                                    {"topicId": "COSA-WIN-T-04-03", "name": "Flexible Single Master Operations (FSMO) Roles"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-WIN-L-04-01", "description": "Implementing and administering Active Directory"},
                                    {"taskId": "COSA-WIN-L-04-02", "description": "User accounts and groups in an Active Directory Domain"},
                                    {"taskId": "COSA-WIN-L-04-03", "description": "Implementing an Active Directory Domain Services (ADDS)"},
                                    {"taskId": "COSA-WIN-L-04-04", "description": "Domain Controller (DC)"},
                                    {"taskId": "COSA-WIN-L-04-05", "description": "Additional Domain Controller (ADC)"},
                                    {"taskId": "COSA-WIN-L-04-06", "description": "Client (Windows 10/11)"},
                                    {"taskId": "COSA-WIN-L-04-07", "description": "Member Server (MS)"}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-WIN-S06-07",
                                "sessionNumber": "Sessions 6 & 7",
                                "hours": {"theory": 4, "lab": 4, "selfLearning": 3},
                                "sourcePage": 7,
                                "theoryTopics": [
                                    {"topicId": "COSA-WIN-T-06-01", "name": "Configuring DNS"},
                                    {"topicId": "COSA-WIN-T-06-02", "name": "Implement DHCP"},
                                    {"topicId": "COSA-WIN-T-06-03", "name": "IP Address Management (IPAM)"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-WIN-L-06-01", "description": "Configuration of DNS server", "toolsAndTech": ["DNS Forward/Reverse Lookup Zones", "Active Directory-Integrated Zones"]},
                                    {"taskId": "COSA-WIN-L-06-02", "description": "Install and configure DHCP", "toolsAndTech": ["DHCP Scopes", "Exclusions", "Reservations"]},
                                    {"taskId": "COSA-WIN-L-06-03", "description": "Manage and maintain DHCP"},
                                    {"taskId": "COSA-WIN-L-06-04", "description": "Implement and Maintain IP Address Management (IPAM)"}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-WIN-S08-09",
                                "sessionNumber": "Sessions 8 & 9",
                                "hours": {"theory": 4, "lab": 4, "selfLearning": 0},
                                "sourcePage": 7,
                                "theoryTopics": [
                                    {"topicId": "COSA-WIN-T-08-01", "name": "Local Policies"},
                                    {"topicId": "COSA-WIN-T-08-02", "name": "Group Policies"},
                                    {"topicId": "COSA-WIN-T-08-03", "name": "Active Directory Backup and Restore"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-WIN-L-08-01", "description": "Implement Local policies & Group policies", "toolsAndTech": ["gpedit.msc", "gpmc.msc", "GPO linking", "LSDOU precedence"]},
                                    {"taskId": "COSA-WIN-L-08-02", "description": "Perform Active Directory Backup"}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-WIN-S10",
                                "sessionNumber": "Session 10",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 7,
                                "theoryTopics": [
                                    {"topicId": "COSA-WIN-T-10-01", "name": "Concept of IIS Web Server"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-WIN-L-10-01", "description": "Implement of IIS Web Server", "toolsAndTech": ["IIS", "Application Pools", "Bindings", "Virtual Directories"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-WIN-S11",
                                "sessionNumber": "Session 11",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 3},
                                "sourcePage": 7,
                                "theoryTopics": [
                                    {"topicId": "COSA-WIN-T-11-01", "name": "Concept of Core and Distributed Network Solutions"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-WIN-L-11-01", "description": "Implement IPv4 and IPv6 addressing"},
                                    {"taskId": "COSA-WIN-L-11-02", "description": "Implement Distributed File System (DFS) and Branch Office solutions", "toolsAndTech": ["DFS Namespaces", "DFS Replication", "BranchCache"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-WIN-S12",
                                "sessionNumber": "Session 12",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 7,
                                "theoryTopics": [
                                    {"topicId": "COSA-WIN-T-12-01", "name": "Concept of Windows Deployment Service (WDS)"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-WIN-L-12-01", "description": "Deploying Windows 10/11 using WDS", "toolsAndTech": ["WDS", "PXE Boot", "Boot images", "Install images"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-WIN-S13-14",
                                "sessionNumber": "Sessions 13 & 14",
                                "hours": {"theory": 4, "lab": 4, "selfLearning": 0},
                                "sourcePage": 7,
                                "theoryTopics": [
                                    {"topicId": "COSA-WIN-T-13-01", "name": "Implement Hyper-V"},
                                    {"topicId": "COSA-WIN-T-13-02", "name": "Configure disks and volumes"},
                                    {"topicId": "COSA-WIN-T-13-03", "name": "Implement server storage"},
                                    {"topicId": "COSA-WIN-T-13-04", "name": "Implement data deduplication"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-WIN-L-13-01", "description": "Install and configure Hyper-V", "toolsAndTech": ["Hyper-V Role", "Virtual Switch Manager"]},
                                    {"taskId": "COSA-WIN-L-13-02", "description": "Configure virtual machine (VM) setting", "toolsAndTech": ["Generation 1/2 VMs", "VHD/VHDX", "Dynamic Memory"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-WIN-S15",
                                "sessionNumber": "Session 15",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 8,
                                "theoryTopics": [
                                    {"topicId": "COSA-WIN-T-15-01", "name": "Concept of File Server Resource Manager (FSRM)"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-WIN-L-15-01", "description": "Implement File Server Resource Manager (FSRM)", "toolsAndTech": ["Quota Management", "File Screening", "Storage Reports"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-WIN-S16",
                                "sessionNumber": "Session 16",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 3},
                                "sourcePage": 8,
                                "theoryTopics": [
                                    {"topicId": "COSA-WIN-T-16-01", "name": "Concept of Network Policy Server (NPS)"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-WIN-L-16-01", "description": "Implement Network Policy Server (NPS)", "toolsAndTech": ["RADIUS Server", "Network Policies", "Connection Request Policies"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-WIN-S17",
                                "sessionNumber": "Session 17",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 8,
                                "theoryTopics": [
                                    {"topicId": "COSA-WIN-T-17-01", "name": "Concept of Network Load Balancing (NLB)"},
                                    {"topicId": "COSA-WIN-T-17-02", "name": "Troubleshooting"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-WIN-L-17-01", "description": "Implement of Network Load Balancing (NLB)"},
                                    {"taskId": "COSA-WIN-L-17-02", "description": "Maintenance and troubleshooting"},
                                    {"taskId": "COSA-WIN-L-17-03", "description": "Introduction to Microsoft Windows 10 & 11 security"},
                                    {"taskId": "COSA-WIN-L-17-04", "description": "Security issues at the Active Directory level"},
                                    {"taskId": "COSA-WIN-L-17-05", "description": "Evaluating and analyzing workstation security"},
                                    {"taskId": "COSA-WIN-L-17-06", "description": "Securing Windows services"}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-WIN-S18",
                                "sessionNumber": "Session 18",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 8,
                                "theoryTopics": [
                                    {"topicId": "COSA-WIN-T-18-01", "name": "Concept of Exchange server"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-WIN-L-18-01", "description": "Installing and implementing of Exchange Server"}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-WIN-S19-20",
                                "sessionNumber": "Sessions 19 & 20",
                                "hours": {"theory": 4, "lab": 4, "selfLearning": 3},
                                "sourcePage": 8,
                                "theoryTopics": [
                                    {"topicId": "COSA-WIN-T-19-01", "name": "Windows Power Shell"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-WIN-L-19-01", "description": "Windows Power Shell Technology Background and Overview", "toolsAndTech": ["cmdlets", "pipelines", "Get-Command", "Get-Help"]},
                                    {"taskId": "COSA-WIN-L-19-02", "description": "Power shell Error Handling and Debugging", "toolsAndTech": ["Try-Catch-Finally", "Trap", "$Error"]},
                                    {"taskId": "COSA-WIN-L-19-03", "description": "Windows Administration using power shell", "toolsAndTech": ["ActiveDirectory module", "WMI / CIM"]},
                                    {"taskId": "COSA-WIN-L-19-04", "description": "Background Jobs and Remote Administration", "toolsAndTech": ["Start-Job", "Invoke-Command", "PSRemoting"]},
                                    {"taskId": "COSA-WIN-L-19-05", "description": "Windows Power Shell Tips & Re-Using Scripts and Functions"}
                                ]
                            }
                        ]
                    },
                    {
                        "sectionId": "COSA-LINUX",
                        "title": "Linux Operating System and Security",
                        "hours": {"total": 115, "theory": 50, "lab": 50, "selfLearning": 15},
                        "sessions": [
                            {
                                "sessionId": "CMCE-COSA-LIN-S01-02",
                                "sessionNumber": "Sessions 1 & 2",
                                "hours": {"theory": 4, "lab": 4, "selfLearning": 0},
                                "sourcePage": 9,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-01-01", "name": "Introduction to Linux"},
                                    {"topicId": "COSA-LIN-T-01-02", "name": "The Linux File System"},
                                    {"topicId": "COSA-LIN-T-01-03", "name": "Working with Files and Directories"},
                                    {"topicId": "COSA-LIN-T-01-04", "name": "Getting Started to Linux"},
                                    {"topicId": "COSA-LIN-T-01-05", "name": "Revision of basic Commands"},
                                    {"topicId": "COSA-LIN-T-01-06", "name": "Access control list and chmod command"},
                                    {"topicId": "COSA-LIN-T-01-07", "name": "chown and commands"},
                                    {"topicId": "COSA-LIN-T-01-08", "name": "Network Commands like telnet, ftp, ssh, and sftp, finger"},
                                    {"topicId": "COSA-LIN-T-01-09", "name": "Use of secondary storage devices (Like: - Hard disk, Floppy, CDROM) in Linux environment and formatting of these devices"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-01-01", "description": "Getting Acquainted with the Linux Environment"},
                                    {
                                        "taskId": "COSA-LIN-L-01-02",
                                        "description": "Use various commands in Linux system (ls, cp, mv, lpr, sort, grep, cat, tac, more, head, tail, man, whatis, whereis, locate, find, diff, file, rm, mkdir, rmdir, cd, pwd, ln and ln –s, gzip and gunzip, zip and unzip,tar and its variants, zcat, cal, bc and bc –l, banner date, time, wc, touch, echo, who, finger, w, whoami, who am i, alias, unalias, touch, push, pop, jobs, ps, etc.)",
                                        "toolsAndTech": ["ls", "cp", "mv", "lpr", "sort", "grep", "cat", "tac", "more", "head", "tail", "man", "whatis", "whereis", "locate", "find", "diff", "file", "rm", "mkdir", "rmdir", "cd", "pwd", "ln", "ln -s", "gzip", "gunzip", "zip", "unzip", "tar", "zcat", "cal", "bc", "bc -l", "banner", "date", "time", "wc", "touch", "echo", "who", "finger", "w", "whoami", "who am i", "alias", "unalias", "push", "pop", "jobs", "ps"]
                                    }
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S03-04",
                                "sessionNumber": "Sessions 3 & 4",
                                "hours": {"theory": 4, "lab": 4, "selfLearning": 3},
                                "sourcePage": 9,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-03-01", "name": "Installation of Linux"},
                                    {"topicId": "COSA-LIN-T-03-02", "name": "The interactive Anaconda installer"},
                                    {"topicId": "COSA-LIN-T-03-03", "name": "A hands-free method of installation"},
                                    {"topicId": "COSA-LIN-T-03-04", "name": "Understanding the boot procedure"},
                                    {"topicId": "COSA-LIN-T-03-05", "name": "Configuring the GRUB boot loader"},
                                    {"topicId": "COSA-LIN-T-03-06", "name": "The Initial RAM Disk"},
                                    {"topicId": "COSA-LIN-T-03-07", "name": "Understanding run levels"},
                                    {"topicId": "COSA-LIN-T-03-08", "name": "Repository & Package Management (RPM & DEB)"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-03-01", "description": "Installation of Linux, configuring Boot Loader, Yellow dog updater configuration", "toolsAndTech": ["GRUB", "initramfs", "systemd targets", "YUM", "RPM", "DEB", "APT"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S05",
                                "sessionNumber": "Session 5",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 9,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-05-01", "name": "Shutdown and Installation concepts"},
                                    {"topicId": "COSA-LIN-T-05-02", "name": "Kick Start Configuration & Customization"},
                                    {"topicId": "COSA-LIN-T-05-03", "name": "Deployment using Kickstart"},
                                    {"topicId": "COSA-LIN-T-05-04", "name": "User administration"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-05-01", "description": "Installation of basic packages, configuring Kickstart, User Administration", "toolsAndTech": ["ks.cfg", "system-config-kickstart", "useradd", "usermod", "userdel"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S06",
                                "sessionNumber": "Session 6",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 10,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-06-01", "name": "Network address Ipv4/Ipv6"},
                                    {"topicId": "COSA-LIN-T-06-02", "name": "Using OpenSSH for network communications"},
                                    {"topicId": "COSA-LIN-T-06-03", "name": "Using VNC for network communication"},
                                    {"topicId": "COSA-LIN-T-06-04", "name": "Network Authentication"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-06-01", "description": "Configuring Network address, OpenSSH, VNC", "toolsAndTech": ["ip", "nmcli", "sshd_config", "ssh-keygen", "vncserver"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S07",
                                "sessionNumber": "Session 7",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 3},
                                "sourcePage": 10,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-07-01", "name": "User & Group Management"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-07-01", "description": "User & Group Management", "toolsAndTech": ["/etc/passwd", "/etc/shadow", "/etc/group", "groupadd", "gpasswd"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S08",
                                "sessionNumber": "Session 8",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 10,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-08-01", "name": "Disk management"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-08-01", "description": "Fdisk, gdisk, LVM", "toolsAndTech": ["fdisk", "gdisk", "pvcreate", "vgcreate", "lvcreate", "lvextend", "resize2fs", "xfs_growfs"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S09",
                                "sessionNumber": "Session 9",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 10,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-09-01", "name": "Network Implementation & print services"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-09-01", "description": "Network Implementation & print services", "toolsAndTech": ["CUPS", "lpr", "lpstat", "cancel"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S10",
                                "sessionNumber": "Session 10",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 10,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-10-01", "name": "Services Management"},
                                    {"topicId": "COSA-LIN-T-10-02", "name": "System Configuration Files"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-10-01", "description": "Working with System configuration files, NIS Configuration", "toolsAndTech": ["systemctl", "journalctl", "ypbind", "ypserv", "/etc/nsswitch.conf"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S11",
                                "sessionNumber": "Session 11",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 3},
                                "sourcePage": 10,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-11-01", "name": "Patches"},
                                    {"topicId": "COSA-LIN-T-11-02", "name": "System Management"},
                                    {"topicId": "COSA-LIN-T-11-03", "name": "X configuration server"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-11-01", "description": "Working with patch management, X configuration", "toolsAndTech": ["patch", "yum update", "xorg.conf", "Wayland/X11"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S12",
                                "sessionNumber": "Session 12",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 10,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-12-01", "name": "Configuration of DNS"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-12-01", "description": "Configuration of DNS", "toolsAndTech": ["named", "BIND", "named.conf", "forwarders", "zone files"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S13",
                                "sessionNumber": "Session 13",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 11,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-13-01", "name": "Introduction to Configuring Services"},
                                    {"topicId": "COSA-LIN-T-13-02", "name": "Setting up an NFS server"},
                                    {"topicId": "COSA-LIN-T-13-03", "name": "Setting up an FTP server"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-13-01", "description": "Configuring NFS", "toolsAndTech": ["/etc/exports", "exportfs", "showmount", "vsftpd"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S14",
                                "sessionNumber": "Session 14",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 11,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-14-01", "name": "The Samba Server: networking with Windows system"},
                                    {"topicId": "COSA-LIN-T-14-02", "name": "Configuring a DHCP server"},
                                    {"topicId": "COSA-LIN-T-14-03", "name": "Configuring a DNS server"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-14-01", "description": "Configuring Samba, DHCP Server, DNS Server", "toolsAndTech": ["smb.conf", "smbclient", "dhcpd.conf", "named.conf"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S15",
                                "sessionNumber": "Session 15",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 11,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-15-01", "name": "Configuring the Apache web server"},
                                    {"topicId": "COSA-LIN-T-15-02", "name": "Apache security & Virtual Hosting"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-15-01", "description": "Configuring Apache Web Server, Virtual hosting", "toolsAndTech": ["httpd.conf", "apache2.conf", "<VirtualHost>", "mod_ssl", ".htaccess"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S16",
                                "sessionNumber": "Session 16",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 3},
                                "sourcePage": 11,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-16-01", "name": "Understanding e-mail delivery"},
                                    {"topicId": "COSA-LIN-T-16-02", "name": "Postfix Mail Server"},
                                    {"topicId": "COSA-LIN-T-16-03", "name": "Dovecot: an IMAP and POP server"},
                                    {"topicId": "COSA-LIN-T-16-04", "name": "Squirrel Mail Web Client"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-16-01", "description": "Configuring Postfix, Dovecot, Squirrel Mail", "toolsAndTech": ["main.cf", "master.cf", "dovecot.conf", "IMAP", "POP3", "SMTP", "SquirrelMail"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S17",
                                "sessionNumber": "Session 17",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 11,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-17-01", "name": "Introduction to Performance Tuning"},
                                    {"topicId": "COSA-LIN-T-17-02", "name": "Maintenance and troubleshooting"},
                                    {"topicId": "COSA-LIN-T-17-03", "name": "The Threat Model and Protection Methods"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-17-01", "description": "Performance tuning, maintenance, and troubleshooting practicals", "toolsAndTech": ["top", "htop", "vmstat", "iostat", "sar", "strace"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S18",
                                "sessionNumber": "Session 18",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 11,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-18-01", "name": "Basic Service Security"},
                                    {"topicId": "COSA-LIN-T-18-02", "name": "Logging and NTP"},
                                    {"topicId": "COSA-LIN-T-18-03", "name": "BIND and DNS Security"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-18-01", "description": "Service security, NTP configuration, and BIND DNS chroot/DNSSEC", "toolsAndTech": ["chrony", "ntpd", "rsyslog", "named-chroot", "DNSSEC"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S19",
                                "sessionNumber": "Session 19",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 11,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-19-01", "name": "Network Authentication: LDAP & NIS"},
                                    {"topicId": "COSA-LIN-T-19-02", "name": "Apache Clustering"},
                                    {"topicId": "COSA-LIN-T-19-03", "name": "Load Balancer"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-19-01", "description": "Configure and implement of LDAP", "toolsAndTech": ["OpenLDAP", "slapd", "ldapadd", "ldapsearch"]},
                                    {"taskId": "COSA-LIN-L-19-02", "description": "Configure and implement of NIS", "toolsAndTech": ["ypserv", "ypbind"]},
                                    {"taskId": "COSA-LIN-L-19-03", "description": "Configure NTP server for time synchronization on local network", "toolsAndTech": ["ntp.conf", "chrony.conf"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S20",
                                "sessionNumber": "Session 20",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 12,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-20-01", "name": "Virtual Machine management"},
                                    {"topicId": "COSA-LIN-T-20-02", "name": "Virtual machine Network Configuration"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-20-01", "description": "KVM / libvirt VM management and network bridge setup", "toolsAndTech": ["virsh", "virt-install", "qemu-kvm", "brctl", "ip link"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S21-22",
                                "sessionNumber": "Sessions 21 & 22",
                                "hours": {"theory": 4, "lab": 4, "selfLearning": 0},
                                "sourcePage": 12,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-21-01", "name": "Introduction to BASH Command Line Interface (CLI) Error Handling"},
                                    {"topicId": "COSA-LIN-T-21-02", "name": "Debugging & Redirection of scripts"},
                                    {"topicId": "COSA-LIN-T-21-03", "name": "Control Structure, Loop"},
                                    {"topicId": "COSA-LIN-T-21-04", "name": "Variable & String"},
                                    {"topicId": "COSA-LIN-T-21-05", "name": "Conditional Statement Regular Expressions"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-21-01", "description": "Working to automate bash commands using bash scripts"},
                                    {"taskId": "COSA-LIN-L-21-02", "description": "Bash script using loops, Strings, regular expressions", "toolsAndTech": ["bash", "while", "for", "if-then-else", "grep", "sed", "awk", "redirection (> >> 2>&1)"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S23",
                                "sessionNumber": "Session 23",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 12,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-23-01", "name": "Automate Task Using Bash Script"},
                                    {"topicId": "COSA-LIN-T-23-02", "name": "Security patches"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-23-01", "description": "Working to automate bash commands using bash scripts", "toolsAndTech": ["crontab", "at", "systemd timers"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S24",
                                "sessionNumber": "Session 24",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 12,
                                "theoryTopics": [
                                    {"topicId": "COSA-LIN-T-24-01", "name": "Logging & Monitoring using script"}
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-24-01", "description": "Working to automate bash commands using bash scripts", "toolsAndTech": ["log monitoring scripts", "mail alert generation"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-COSA-LIN-S25",
                                "sessionNumber": "Session 25",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 3},
                                "sourcePage": 12,
                                "theoryTopics": [
                                    {
                                        "topicId": "COSA-LIN-T-25-01",
                                        "name": "Enterprise Troubleshooting Scenario: XYZ Technologies has deployed a Linux server hosting multiple services. Following a system update, users have reported several issues: o The company website is inaccessible, o Remote SSH access is failing for some users, o A shared directory is not accessible, o A backup script is failing to execute. As the Linux Administrator, identify and resolve the issues."
                                    }
                                ],
                                "labTasks": [
                                    {"taskId": "COSA-LIN-L-25-01", "description": "Diagnose Apache service and restore web access", "toolsAndTech": ["systemctl status httpd", "apachectl configtest", "port 80/443 check"]},
                                    {"taskId": "COSA-LIN-L-25-02", "description": "Verify SSH configuration and user authentication", "toolsAndTech": ["/etc/ssh/sshd_config", "AllowUsers", "PermitRootLogin", "firewalld", "SELinux"]},
                                    {"taskId": "COSA-LIN-L-25-03", "description": "Correct file permissions and ACLs for the shared directory", "toolsAndTech": ["chmod", "chown", "setfacl", "getfacl"]},
                                    {"taskId": "COSA-LIN-L-25-04", "description": "Debug the provided Bash backup script", "toolsAndTech": ["bash -x", "syntax checks", "exit codes"]},
                                    {"taskId": "COSA-LIN-L-25-05", "description": "Review relevant system logs to identify the root cause", "toolsAndTech": ["/var/log/messages", "/var/log/secure", "/var/log/httpd/", "journalctl -xe"]},
                                    {"taskId": "COSA-LIN-L-25-06", "description": "Validate that all services are functioning correctly"}
                                ]
                            }
                        ]
                    }
                ]
            },
            {
                "moduleId": "ITISS03",
                "officialTitle": "Advanced Programming Concepts",
                "normalizedTitle": "Advanced Programming Concepts",
                "shortCode": "APC",
                "examStage": "CMCE",
                "pageRange": {"start": 14, "end": 17},
                "duration": {
                    "totalHours": 90,
                    "theoryHours": 30,
                    "labHoursOfficial": 40,
                    "selfLearningHours": 20,
                    "marksDistributionTableLabHours": 60
                },
                "evaluation": {
                    "theoryExamPercent": 40,
                    "labExamPercent": 40,
                    "internalAssessmentPercent": 20,
                    "questionsInCE": 40,
                    "ceMarks": 40,
                    "labMarks": 40,
                    "iaMarks": 20,
                    "totalMarks": 100
                },
                "objective": "To develop students with the ability to efficiently automate tasks, manage data using Python and MYSQL.",
                "prerequisites": "Basics of Computer Fundamentals and Database",
                "courseMaterial": {
                    "textbooks": [
                        "Learning with Python by Allen Downey/ Wiley"
                    ],
                    "referenceBooks": [
                        "Python for Unix and Linux System Administration"
                    ]
                },
                "sections": [
                    {
                        "sectionId": "APC-MYSQL",
                        "title": "A. MySQL",
                        "hours": {"total": 30, "theory": 10, "lab": 12, "selfLearning": 8},
                        "sessions": [
                            {
                                "sessionId": "CMCE-APC-SQL-S01",
                                "sessionNumber": "Session 1",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 2},
                                "sourcePage": 14,
                                "theoryTopics": [
                                    {"topicId": "APC-SQL-T-01-01", "name": "Concepts of databases, tables, and schemas"},
                                    {"topicId": "APC-SQL-T-01-02", "name": "Syntax and examples for creating databases"},
                                    {"topicId": "APC-SQL-T-01-03", "name": "Best practices for organizing and naming databases"},
                                    {"topicId": "APC-SQL-T-01-04", "name": "Syntax and examples for dropping databases"}
                                ],
                                "labTasks": [
                                    {"taskId": "APC-SQL-L-01-01", "description": "Create a MYSQL user", "toolsAndTech": ["CREATE USER", "GRANT ALL PRIVILEGES"]},
                                    {"taskId": "APC-SQL-L-01-02", "description": "Create a database add tables and then add data into those tables", "toolsAndTech": ["CREATE DATABASE", "CREATE TABLE", "INSERT INTO"]},
                                    {"taskId": "APC-SQL-L-01-03", "description": "Delete/Modify a Table or Database", "toolsAndTech": ["ALTER TABLE", "DROP TABLE", "DROP DATABASE"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-APC-SQL-S02-03",
                                "sessionNumber": "Sessions 2 & 3",
                                "hours": {"theory": 4, "lab": 6, "selfLearning": 2},
                                "sourcePage": 14,
                                "theoryTopics": [
                                    {"topicId": "APC-SQL-T-02-01", "name": "Writing SELECT statements to fetch data"},
                                    {"topicId": "APC-SQL-T-02-02", "name": "Using WHERE clause for filtering data"},
                                    {"topicId": "APC-SQL-T-02-03", "name": "Sorting data using ORDER BY"},
                                    {"topicId": "APC-SQL-T-02-04", "name": "Basic JOIN operations to combine data from multiple tables"}
                                ],
                                "labTasks": [
                                    {"taskId": "APC-SQL-L-02-01", "description": "Write SELECT statements to retrieve specific data from a database"},
                                    {"taskId": "APC-SQL-L-02-02", "description": "Use WHERE clauses to filter data and extract relevant information"},
                                    {"taskId": "APC-SQL-L-02-03", "description": "Apply ORDER BY clauses to sort retrieved data for analytical purposes", "toolsAndTech": ["SELECT", "WHERE", "ORDER BY ASC/DESC", "INNER JOIN", "LEFT JOIN"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-APC-SQL-S04-05",
                                "sessionNumber": "Sessions 4 & 5",
                                "hours": {"theory": 4, "lab": 4, "selfLearning": 4},
                                "sourcePage": 14,
                                "theoryTopics": [
                                    {"topicId": "APC-SQL-T-04-01", "name": "Using aggregate functions (SUM, COUNT, AVG)"},
                                    {"topicId": "APC-SQL-T-04-02", "name": "GROUP BY and HAVING clauses for grouped data"},
                                    {"topicId": "APC-SQL-T-04-03", "name": "Subqueries and nested queries"}
                                ],
                                "labTasks": [
                                    {"taskId": "APC-SQL-L-04-01", "description": "Utilize aggregate functions (SUM, COUNT, AVG) to perform calculations on dataset columns"},
                                    {"taskId": "APC-SQL-L-04-02", "description": "Employ GROUP BY clauses to group data based on specified criteria"},
                                    {"taskId": "APC-SQL-L-04-03", "description": "Use HAVING clauses to filter grouped data based on aggregate conditions", "toolsAndTech": ["SUM", "COUNT", "AVG", "MIN", "MAX", "GROUP BY", "HAVING", "Nested Subqueries"]}
                                ]
                            }
                        ]
                    },
                    {
                        "sectionId": "APC-PYTHON",
                        "title": "B. Python",
                        "hours": {"total": 60, "theory": 20, "lab": 28, "selfLearning": 12},
                        "sessions": [
                            {
                                "sessionId": "CMCE-APC-PY-S06",
                                "sessionNumber": "Session 6",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 0},
                                "sourcePage": 15,
                                "theoryTopics": [
                                    {"topicId": "APC-PY-T-06-01", "name": "Installing Python"},
                                    {"topicId": "APC-PY-T-06-02", "name": "Your First Python Program"},
                                    {"topicId": "APC-PY-T-06-03", "name": "Declaring Functions"},
                                    {"topicId": "APC-PY-T-06-04", "name": "Overview of Objects"},
                                    {"topicId": "APC-PY-T-06-05", "name": "Indenting Code"},
                                    {"topicId": "APC-PY-T-06-06", "name": "Native Data types"}
                                ],
                                "labTasks": [
                                    {"taskId": "APC-PY-L-06-01", "description": "Try to install Python in windows and Linux (if by default not installed)"},
                                    {"taskId": "APC-PY-L-06-02", "description": "Program on Datatypes"},
                                    {"taskId": "APC-PY-L-06-03", "description": "Make small program to print Hello Word (Source verbatim: 'Hello Word')"},
                                    {"taskId": "APC-PY-L-06-04", "description": "Make a script file in Python and run that script"},
                                    {"taskId": "APC-PY-L-06-05", "description": "Take an input from user while running the program and print the output", "toolsAndTech": ["input()", "print()"]},
                                    {"taskId": "APC-PY-L-06-06", "description": "Use for/while loop and If-else condition in program", "toolsAndTech": ["for", "while", "if-elif-else"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-APC-PY-S07-08",
                                "sessionNumber": "Sessions 7 & 8",
                                "hours": {"theory": 4, "lab": 4, "selfLearning": 2},
                                "sourcePage": 15,
                                "theoryTopics": [
                                    {"topicId": "APC-PY-T-07-01", "name": "Introducing Dictionaries"},
                                    {"topicId": "APC-PY-T-07-02", "name": "Defining Dictionaries"},
                                    {"topicId": "APC-PY-T-07-03", "name": "Modifying Dictionaries"},
                                    {"topicId": "APC-PY-T-07-04", "name": "Deleting Items from Dictionaries"},
                                    {"topicId": "APC-PY-T-07-05", "name": "Introducing Lists"},
                                    {"topicId": "APC-PY-T-07-06", "name": "Defining Lists"},
                                    {"topicId": "APC-PY-T-07-07", "name": "Adding Elements to Lists"},
                                    {"topicId": "APC-PY-T-07-08", "name": "Searching Lists"},
                                    {"topicId": "APC-PY-T-07-09", "name": "Deleting List Elements"},
                                    {"topicId": "APC-PY-T-07-10", "name": "Using List Operators"}
                                ],
                                "labTasks": [
                                    {"taskId": "APC-PY-L-07-01", "description": "Create a dictionary, print that dictionary"},
                                    {"taskId": "APC-PY-L-07-02", "description": "Use for/while loop while running the program"},
                                    {"taskId": "APC-PY-L-07-03", "description": "Insert/delete an item in dictionary", "toolsAndTech": ["dict[key] = val", "del dict[key]", "dict.pop()", "list methods"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-APC-PY-S09",
                                "sessionNumber": "Session 9",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 2},
                                "sourcePage": 15,
                                "theoryTopics": [
                                    {"topicId": "APC-PY-T-09-01", "name": "Introducing Tuples"},
                                    {"topicId": "APC-PY-T-09-02", "name": "Declaring variables"},
                                    {"topicId": "APC-PY-T-09-03", "name": "Referencing Variables"},
                                    {"topicId": "APC-PY-T-09-04", "name": "Assigning Multiple Values at Once"},
                                    {"topicId": "APC-PY-T-09-05", "name": "Joining Lists and Splitting Strings"},
                                    {"topicId": "APC-PY-T-09-06", "name": "Introduction to Set"}
                                ],
                                "labTasks": [
                                    {"taskId": "APC-PY-L-09-01", "description": "Create a tuple, print that tuple"},
                                    {"taskId": "APC-PY-L-09-02", "description": "Use for/while loop while running the program"},
                                    {"taskId": "APC-PY-L-09-03", "description": "Insert/delete an item in tuple", "toolsAndTech": ["tuple immutability", "tuple concatenation", "sets"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-APC-PY-S10",
                                "sessionNumber": "Session 10",
                                "hours": {"theory": 2, "lab": 2, "selfLearning": 2},
                                "sourcePage": 16,
                                "theoryTopics": [
                                    {"topicId": "APC-PY-T-10-01", "name": "Optional and Named Arguments"},
                                    {"topicId": "APC-PY-T-10-02", "name": "type, str, dir, and Other Built-In Functions"},
                                    {"topicId": "APC-PY-T-10-03", "name": "Object References"},
                                    {"topicId": "APC-PY-T-10-04", "name": "Socket with Python"}
                                ],
                                "labTasks": [
                                    {"taskId": "APC-PY-L-10-01", "description": "Append/insert/extend/remove/sort/reverse a list"},
                                    {"taskId": "APC-PY-L-10-02", "description": "Append/insert/extend/remove/sort/reverse a string"},
                                    {"taskId": "APC-PY-L-10-03", "description": "Use Built-in functions", "toolsAndTech": ["type()", "str()", "dir()", "socket module", "list methods"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-APC-PY-S11",
                                "sessionNumber": "Session 11",
                                "hours": {"theory": 2, "lab": 4, "selfLearning": 2},
                                "sourcePage": 16,
                                "theoryTopics": [
                                    {"topicId": "APC-PY-T-11-01", "name": "Regular Expressions Using python"},
                                    {"topicId": "APC-PY-T-11-02", "name": "Scripting in Python"},
                                    {"topicId": "APC-PY-T-11-03", "name": "Functions and Functional Programming"}
                                ],
                                "labTasks": [
                                    {
                                        "taskId": "APC-PY-L-11-01",
                                        "description": "Use regular expression to take a regular expression and search any pattern. Do all of these with the help of regular expression: Match a single character except newline, Match a word, Match a single whitespace character, Match any non-whitespace character",
                                        "toolsAndTech": ["re module", "re.search", "re.match", "re.findall", ".", "\\w+", "\\s", "\\S"]
                                    }
                                ]
                            },
                            {
                                "sessionId": "CMCE-APC-PY-S12",
                                "sessionNumber": "Session 12",
                                "hours": {"theory": 2, "lab": 3, "selfLearning": 0},
                                "sourcePage": 16,
                                "theoryTopics": [
                                    {"topicId": "APC-PY-T-12-01", "name": "Object Oriented Linux Environment"},
                                    {"topicId": "APC-PY-T-12-02", "name": "Classes, Objects and OOPS concepts"}
                                ],
                                "labTasks": [
                                    {"taskId": "APC-PY-L-12-01", "description": "Do practice of memory management questions"},
                                    {"taskId": "APC-PY-L-12-02", "description": "To find out Current directory of a file", "toolsAndTech": ["os.getcwd()", "os.path.dirname()", "Path.cwd()"]},
                                    {"taskId": "APC-PY-L-12-03", "description": "To find out all folders & files inside given folder", "toolsAndTech": ["os.listdir()", "os.walk()"]},
                                    {"taskId": "APC-PY-L-12-04", "description": "To find out absolute path and relative path", "toolsAndTech": ["os.path.abspath()", "os.path.relpath()"]},
                                    {"taskId": "APC-PY-L-12-05", "description": "To check if a file or folder exists or not", "toolsAndTech": ["os.path.exists()", "os.path.isfile()", "os.path.isdir()"]},
                                    {"taskId": "APC-PY-L-12-06", "description": "To create/remove a Directory", "toolsAndTech": ["os.mkdir()", "os.makedirs()", "os.rmdir()"]},
                                    {"taskId": "APC-PY-L-12-07", "description": "To check the permissions", "toolsAndTech": ["os.access()", "os.stat()"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-APC-PY-S13-14",
                                "sessionNumber": "Sessions 13 & 14",
                                "hours": {"theory": 4, "lab": 6, "selfLearning": 0},
                                "sourcePage": 17,
                                "theoryTopics": [
                                    {"topicId": "APC-PY-T-13-01", "name": "File Handling"},
                                    {"topicId": "APC-PY-T-13-02", "name": "Directory Access Permissions"},
                                    {"topicId": "APC-PY-T-13-03", "name": "Controls Socket"}
                                ],
                                "labTasks": [
                                    {"taskId": "APC-PY-L-13-01", "description": "To read or write a file using python", "toolsAndTech": ["open()", "read()", "write()", "with open() as f:"]},
                                    {"taskId": "APC-PY-L-13-02", "description": "Print everything written in a file"},
                                    {"taskId": "APC-PY-L-13-03", "description": "Count, lines of the file"},
                                    {"taskId": "APC-PY-L-13-04", "description": "Count, words of the file"},
                                    {"taskId": "APC-PY-L-13-05", "description": "To read a web page content", "toolsAndTech": ["urllib.request", "requests"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-APC-PY-S15",
                                "sessionNumber": "Session 15",
                                "hours": {"theory": 2, "lab": 5, "selfLearning": 4},
                                "sourcePage": 17,
                                "theoryTopics": [
                                    {"topicId": "APC-PY-T-15-01", "name": "Libraries (hashlibs, Shodan, datetime) (Source verbatim: 'hashlibs')"},
                                    {"topicId": "APC-PY-T-15-02", "name": "Servers and Clients Arch"},
                                    {"topicId": "APC-PY-T-15-03", "name": "Web Servers and Client scripting"},
                                    {"topicId": "APC-PY-T-15-04", "name": "Exploit Development techniques"},
                                    {"topicId": "APC-PY-T-15-05", "name": "Debugging basics"}
                                ],
                                "labTasks": [
                                    {"taskId": "APC-PY-L-15-01", "description": "Create a socket between a server and a client then analyses and monitor all activities of client (Source verbatim: 'analyses')", "toolsAndTech": ["socket.socket", "bind", "listen", "accept", "connect", "send", "recv"]},
                                    {"taskId": "APC-PY-L-15-02", "description": "Exploit using socket programming"},
                                    {"taskId": "APC-PY-L-15-03", "description": "Exploit analysis"},
                                    {"taskId": "APC-PY-L-15-04", "description": "Debugging", "toolsAndTech": ["pdb", "logging"]}
                                ]
                            }
                        ]
                    }
                ]
            },
            {
                "moduleId": "ITISS04",
                "officialTitle": "IT Infrastructure and Management and DevOps",
                "normalizedTitle": "IT Infrastructure Management and DevOps",
                "shortCode": "IIMD",
                "examStage": "CMCE",
                "pageRange": {"start": 42, "end": 48},
                "duration": {
                    "totalHours": 120,
                    "theoryHours": 50,
                    "labHoursOfficial": 40,
                    "selfLearningHours": 30,
                    "marksDistributionTableLabHours": 70
                },
                "evaluation": {
                    "theoryExamPercent": 40,
                    "labExamPercent": 40,
                    "internalAssessmentPercent": 20,
                    "questionsInCE": 40,
                    "ceMarks": 40,
                    "labMarks": 40,
                    "iaMarks": 20,
                    "totalMarks": 100
                },
                "objective": "To develop students’ skills in IT infrastructure management, DevOps, cloud technologies, and infrastructure automation.",
                "courseMaterial": {
                    "textbooks": [
                        "No specific courseware for the module, faculty may share some course materials."
                    ],
                    "referenceBooks": []
                },
                "sections": [
                    {
                        "sectionId": "IIMD-ITIM",
                        "title": "A. ITIM (10T + 3SL)",
                        "hours": {"total": 13, "theory": 10, "lab": 0, "selfLearning": 3},
                        "subsections": [
                            {
                                "subsectionId": "IIMD-ITIM-ITIL",
                                "title": "i. Introduction to ITIL",
                                "sessions": [
                                    {
                                        "sessionId": "CMCE-IIMD-ITIL-S01",
                                        "sessionNumber": "Session 1",
                                        "hours": {"theory": 2, "lab": 0, "selfLearning": 0},
                                        "sourcePage": 42,
                                        "theoryTopics": [
                                            {"topicId": "IIMD-ITIL-T-01-01", "name": "Service Strategy: General strategy"},
                                            {"topicId": "IIMD-ITIL-T-01-02", "name": "Service Strategy: Competition and market space"},
                                            {"topicId": "IIMD-ITIL-T-01-03", "name": "Service Strategy: Service provider types"},
                                            {"topicId": "IIMD-ITIL-T-01-04", "name": "Service Strategy: Service management as a strategic asset"},
                                            {"topicId": "IIMD-ITIL-T-01-05", "name": "Service Strategy: Key process activities"},
                                            {"topicId": "IIMD-ITIL-T-01-06", "name": "Service Strategy: Financial management"},
                                            {"topicId": "IIMD-ITIL-T-01-07", "name": "Service Strategy: Service portfolio management"},
                                            {"topicId": "IIMD-ITIL-T-01-08", "name": "Service Strategy: Demand management"},
                                            {"topicId": "IIMD-ITIL-T-01-09", "name": "Service Strategy: Key roles and responsibilities of staff"}
                                        ],
                                        "labTasks": []
                                    },
                                    {
                                        "sessionId": "CMCE-IIMD-ITIL-S02",
                                        "sessionNumber": "Session 2",
                                        "hours": {"theory": 2, "lab": 0, "selfLearning": 0},
                                        "sourcePage": 42,
                                        "theoryTopics": [
                                            {"topicId": "IIMD-ITIL-T-02-01", "name": "Service Design: Design of architecture, processes, policies, documentation, and allowing for future business requirements"},
                                            {"topicId": "IIMD-ITIL-T-02-02", "name": "Service Design: Service Design Package (SDP)"},
                                            {"topicId": "IIMD-ITIL-T-02-03", "name": "Service Design: Service catalog management"},
                                            {"topicId": "IIMD-ITIL-T-02-04", "name": "Service Design: Service level management"},
                                            {"topicId": "IIMD-ITIL-T-02-05", "name": "Service Design: Designing for capacity management"},
                                            {"topicId": "IIMD-ITIL-T-02-06", "name": "Service Design: IT service continuity"},
                                            {"topicId": "IIMD-ITIL-T-02-07", "name": "Service Design: Information Security"}
                                        ],
                                        "labTasks": []
                                    },
                                    {
                                        "sessionId": "CMCE-IIMD-ITIL-S03",
                                        "sessionNumber": "Session 3",
                                        "hours": {"theory": 2, "lab": 0, "selfLearning": 0},
                                        "sourcePage": 42,
                                        "theoryTopics": [
                                            {"topicId": "IIMD-ITIL-T-03-01", "name": "Service Transition: Service Asset and Configuration Management"},
                                            {"topicId": "IIMD-ITIL-T-03-02", "name": "Service Transition: Transition Planning and Support"},
                                            {"topicId": "IIMD-ITIL-T-03-03", "name": "Service Transition: Release and deployment management"},
                                            {"topicId": "IIMD-ITIL-T-03-04", "name": "Service Transition: Change Management"},
                                            {"topicId": "IIMD-ITIL-T-03-05", "name": "Service Transition: Knowledge Management"},
                                            {"topicId": "IIMD-ITIL-T-03-06", "name": "Service Transition: key roles of staff"},
                                            {"topicId": "IIMD-ITIL-T-03-07", "name": "Service Operation: Balancing conflicting goals (e.g. reliability Vs cost etc.)"},
                                            {"topicId": "IIMD-ITIL-T-03-08", "name": "Service Operation: Event management"},
                                            {"topicId": "IIMD-ITIL-T-03-09", "name": "Service Operation: Incident management"},
                                            {"topicId": "IIMD-ITIL-T-03-10", "name": "Service Operation: Problem management"},
                                            {"topicId": "IIMD-ITIL-T-03-11", "name": "Service Operation: Event fulfillment"},
                                            {"topicId": "IIMD-ITIL-T-03-12", "name": "Service Operation: Asset management"},
                                            {"topicId": "IIMD-ITIL-T-03-13", "name": "Service Operation: Service desk"},
                                            {"topicId": "IIMD-ITIL-T-03-14", "name": "Service Operation: Technical and application management"},
                                            {"topicId": "IIMD-ITIL-T-03-15", "name": "Service Operation: Key roles and responsibilities for staff"}
                                        ],
                                        "labTasks": []
                                    },
                                    {
                                        "sessionId": "CMCE-IIMD-ITIL-S04",
                                        "sessionNumber": "Session 4",
                                        "hours": {"theory": 2, "lab": 0, "selfLearning": 2},
                                        "sourcePage": 43,
                                        "theoryTopics": [
                                            {"topicId": "IIMD-ITIL-T-04-01", "name": "Continual Service Improvement (CSI): Training and awareness"},
                                            {"topicId": "IIMD-ITIL-T-04-02", "name": "Continual Service Improvement (CSI): Ongoing scheduling"},
                                            {"topicId": "IIMD-ITIL-T-04-03", "name": "Continual Service Improvement (CSI): Roles created"},
                                            {"topicId": "IIMD-ITIL-T-04-04", "name": "Continual Service Improvement (CSI): Ownership assigned"}
                                        ],
                                        "labTasks": []
                                    }
                                ]
                            },
                            {
                                "subsectionId": "IIMD-ITIM-DCM",
                                "title": "ii. Data Center Management",
                                "sessions": [
                                    {
                                        "sessionId": "CMCE-IIMD-DCM-S05",
                                        "sessionNumber": "Session 5",
                                        "hours": {"theory": 2, "lab": 0, "selfLearning": 1},
                                        "sourcePage": 43,
                                        "theoryTopics": [
                                            {"topicId": "IIMD-DCM-T-05-01", "name": "Introduction: Data Center Architecture, Requirements & prerequisites"},
                                            {"topicId": "IIMD-DCM-T-05-02", "name": "Introduction: Required Physical Area for Equipment and Unoccupied Space"},
                                            {"topicId": "IIMD-DCM-T-05-03", "name": "Introduction: Required power to run all the devices"},
                                            {"topicId": "IIMD-DCM-T-05-04", "name": "Introduction: Required cooling and HVAC"},
                                            {"topicId": "IIMD-DCM-T-05-05", "name": "Introduction: Required Network bandwidth"},
                                            {"topicId": "IIMD-DCM-T-05-06", "name": "Introduction: Selecting a Geographic Location"},
                                            {"topicId": "IIMD-DCM-T-05-07", "name": "Introduction: Guidelines for Planning a Data Center"},
                                            {"topicId": "IIMD-DCM-T-05-08", "name": "Infrastructure in a Data Center: Modular Cabling Design"},
                                            {"topicId": "IIMD-DCM-T-05-09", "name": "Infrastructure in a Data Center: Points of Distribution"},
                                            {"topicId": "IIMD-DCM-T-05-10", "name": "Infrastructure in a Data Center: ISP Network Infrastructure and WAN Links"},
                                            {"topicId": "IIMD-DCM-T-05-11", "name": "Infrastructure in a Data Center: Network Operations Center and Monitoring"},
                                            {"topicId": "IIMD-DCM-T-05-12", "name": "Infrastructure in a Data Center: Data center physical security, Logical security, and cleaning"}
                                        ],
                                        "labTasks": []
                                    }
                                ]
                            }
                        ]
                    },
                    {
                        "sectionId": "IIMD-DEVOPS",
                        "title": "B. DevOps (40 T + 40L + 27 SL)",
                        "hours": {"total": 107, "theory": 40, "lab": 40, "selfLearning": 27},
                        "sessions": [
                            {
                                "sessionId": "CMCE-IIMD-DEV-S06",
                                "sessionNumber": "Session 6: Basics of Virtualization",
                                "hours": {"theory": 2, "lab": 0, "selfLearning": 1},
                                "sourcePage": 44,
                                "theoryTopics": [
                                    {"topicId": "IIMD-DEV-T-06-01", "name": "Introduction of virtualization"},
                                    {"topicId": "IIMD-DEV-T-06-02", "name": "Virtualization types: type1, type2"},
                                    {"topicId": "IIMD-DEV-T-06-03", "name": "Virtualization, Hardware Virtualization, Para-Virtualization, Cloning, Snapshot, and Template"}
                                ],
                                "labTasks": []
                            },
                            {
                                "sessionId": "CMCE-IIMD-DEV-S07",
                                "sessionNumber": "Session 7: Storage Area Network",
                                "hours": {"theory": 2, "lab": 0, "selfLearning": 1},
                                "sourcePage": 44,
                                "theoryTopics": [
                                    {"topicId": "IIMD-DEV-T-07-01", "name": "Configuring a SAN (FreeNAS)"},
                                    {"topicId": "IIMD-DEV-T-07-02", "name": "Using SAN for high availability"},
                                    {"topicId": "IIMD-DEV-T-07-03", "name": "ZFS Volume Configuration"},
                                    {"topicId": "IIMD-DEV-T-07-04", "name": "IP-Based Storage Communication"}
                                ],
                                "labTasks": []
                            },
                            {
                                "sessionId": "CMCE-IIMD-DEV-S08",
                                "sessionNumber": "Session 8: Cloud Computing",
                                "hours": {"theory": 2, "lab": 0, "selfLearning": 3},
                                "sourcePage": 44,
                                "theoryTopics": [
                                    {"topicId": "IIMD-DEV-T-08-01", "name": "Introduction to Cloud"},
                                    {"topicId": "IIMD-DEV-T-08-02", "name": "Cloud Computing, Cloud SPI Model, Cloud Computing Deployment Model (Public, Private, and Hybrid), Cloud Security (SLA and IAM)."},
                                    {"topicId": "IIMD-DEV-T-08-03", "name": "Cloud architecture"},
                                    {"topicId": "IIMD-DEV-T-08-04", "name": "Service models: IaaS, PaaS, SaaS"},
                                    {"topicId": "IIMD-DEV-T-08-05", "name": "Services provided by Cloud (Compute, Database, Developer Tools, Storage, Media, Mobile, Web, Security, Integration, etc.)"},
                                    {"topicId": "IIMD-DEV-T-08-06", "name": "Cloud development best practices"},
                                    {"topicId": "IIMD-DEV-T-08-07", "name": "Learn how cloud API integration is done"}
                                ],
                                "labTasks": []
                            },
                            {
                                "sessionId": "CMCE-IIMD-DEV-S09-10",
                                "sessionNumber": "Sessions 9 & 10: Infrastructure Provisioning using Chef and Puppet",
                                "hours": {"theory": 4, "lab": 4, "selfLearning": 2},
                                "sourcePage": 44,
                                "theoryTopics": [
                                    {"topicId": "IIMD-DEV-T-09-01", "name": "Chef Basics: Chef Architecture"},
                                    {"topicId": "IIMD-DEV-T-09-02", "name": "Chef Basics: Chef installation"},
                                    {"topicId": "IIMD-DEV-T-09-03", "name": "Chef Basics: Chef Usage"},
                                    {"topicId": "IIMD-DEV-T-09-04", "name": "Puppet Basics: Puppet Architecture"},
                                    {"topicId": "IIMD-DEV-T-09-05", "name": "Puppet Basics: Puppet Installation"},
                                    {"topicId": "IIMD-DEV-T-09-06", "name": "Puppet Basics: Puppet Usage"}
                                ],
                                "labTasks": [
                                    {"taskId": "IIMD-DEV-L-09-01", "description": "Configuring Chef to perform infrastructure provisioning", "toolsAndTech": ["Chef", "Cookbooks", "Recipes"]},
                                    {"taskId": "IIMD-DEV-L-09-02", "description": "Configuring Puppet to perform infrastructure provisioning", "toolsAndTech": ["Puppet", "Manifests", "Modules"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-IIMD-DEV-S11",
                                "sessionNumber": "Session 11: Network Monitoring using Prometheus",
                                "hours": {"theory": 2, "lab": 4, "selfLearning": 2},
                                "sourcePage": 44,
                                "theoryTopics": [
                                    {"topicId": "IIMD-DEV-T-11-01", "name": "Prometheus and its concepts"},
                                    {"topicId": "IIMD-DEV-T-11-02", "name": "Prometheus installation"},
                                    {"topicId": "IIMD-DEV-T-11-03", "name": "Prometheus usage"},
                                    {"topicId": "IIMD-DEV-T-11-04", "name": "Prometheus monitoring"}
                                ],
                                "labTasks": [
                                    {"taskId": "IIMD-DEV-L-11-01", "description": "Install and configure Prometheus on a Linux server"},
                                    {"taskId": "IIMD-DEV-L-11-02", "description": "Monitor Linux systems using Node Exporter", "toolsAndTech": ["Node Exporter", "Port 9100"]},
                                    {"taskId": "IIMD-DEV-L-11-03", "description": "Monitor Windows systems using Windows Exporter", "toolsAndTech": ["Windows Exporter", "WMI"]},
                                    {"taskId": "IIMD-DEV-L-11-04", "description": "Visualize system metrics using Prometheus Web UI", "toolsAndTech": ["PromQL", "Prometheus Web UI"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-IIMD-DEV-S12-15",
                                "sessionNumber": "Sessions 12, 13, 14 & 15: DevOps and Docker",
                                "hours": {"theory": 6, "lab": 4, "selfLearning": 4},
                                "sourcePage": 45,
                                "theoryTopics": [
                                    {"topicId": "IIMD-DEV-T-12-01", "name": "Introduction to DevOps"},
                                    {"topicId": "IIMD-DEV-T-12-02", "name": "CI/CD Pipelines"},
                                    {"topicId": "IIMD-DEV-T-12-03", "name": "Docker concepts"},
                                    {"topicId": "IIMD-DEV-T-12-04", "name": "Docker commands"},
                                    {"topicId": "IIMD-DEV-T-12-05", "name": "Docker composes (Source verbatim: 'Docker composes')"},
                                    {"topicId": "IIMD-DEV-T-12-06", "name": "Docker Networking"},
                                    {"topicId": "IIMD-DEV-T-12-07", "name": "Volumes"},
                                    {"topicId": "IIMD-DEV-T-12-08", "name": "Docker Compose"},
                                    {"topicId": "IIMD-DEV-T-12-09", "name": "Tagging and pushing images to Docker hub"}
                                ],
                                "labTasks": [
                                    {
                                        "taskId": "IIMD-DEV-L-12-01",
                                        "description": "Create an httpd container running on port 8000. Name the container as web5. Do not map any directory. Create an 'index.html' file & copy this file inside the container and check if the website displays your webpage. Again, modify the 'index.html' file and copy it inside the container, and check if the website is updated or not",
                                        "parameters": {
                                            "baseImage": "httpd",
                                            "containerName": "web5",
                                            "hostPort": 8000,
                                            "containerPort": 80,
                                            "mapping": "none",
                                            "fileAction": "docker cp index.html web5:..."
                                        }
                                    },
                                    {
                                        "taskId": "IIMD-DEV-L-12-02",
                                        "description": "Create a C program(exe). Test the program on-base machine. Then create an image using Docker file to execute this exe program. Give image name as 'Name: v1'",
                                        "parameters": {
                                            "compiledBinary": "C executable",
                                            "dockerfileDirective": "ENTRYPOINT / CMD",
                                            "imageName": "Name: v1"
                                        }
                                    },
                                    {
                                        "taskId": "IIMD-DEV-L-12-03",
                                        "description": "Try the above with a program that requires user input",
                                        "parameters": {"executionMode": "Interactive (-it)"}
                                    }
                                ]
                            },
                            {
                                "sessionId": "CMCE-IIMD-DEV-S16-17",
                                "sessionNumber": "Sessions 16 & 17: Git and GitHub",
                                "hours": {"theory": 3, "lab": 4, "selfLearning": 1},
                                "sourcePage": 45,
                                "theoryTopics": [
                                    {"topicId": "IIMD-DEV-T-16-01", "name": "Introduction: Introduction to Git"},
                                    {"topicId": "IIMD-DEV-T-16-02", "name": "Introduction: Core Concepts"},
                                    {"topicId": "IIMD-DEV-T-16-03", "name": "Introduction: Going Command Line"},
                                    {"topicId": "IIMD-DEV-T-16-04", "name": "Basic Git workflow with GitHub: Welcome to GitHub"},
                                    {"topicId": "IIMD-DEV-T-16-05", "name": "Basic Git workflow with GitHub: Setup the Project Folder"},
                                    {"topicId": "IIMD-DEV-T-16-06", "name": "Basic Git workflow with GitHub: Git Configuration (User Name and Email)"},
                                    {"topicId": "IIMD-DEV-T-16-07", "name": "Basic Git workflow with GitHub: Copy the Repository from GitHub to Your Local Computer (git clone)"},
                                    {"topicId": "IIMD-DEV-T-16-08", "name": "Basic Git workflow with GitHub: The First Commit"},
                                    {"topicId": "IIMD-DEV-T-16-09", "name": "Basic Git workflow with GitHub: Publishing Changes back to GitHub (push)"}
                                ],
                                "labTasks": [
                                    {
                                        "taskId": "IIMD-DEV-L-16-01",
                                        "description": "Hands-on Git configuration, repository cloning, staging, committing, and pushing to remote GitHub repository",
                                        "toolsAndTech": ["git config", "git clone", "git add", "git commit", "git push", "git status", "git log"]
                                    }
                                ]
                            },
                            {
                                "sessionId": "CMCE-IIMD-DEV-S18-19",
                                "sessionNumber": "Sessions 18 & 19: Jenkins",
                                "hours": {"theory": 4, "lab": 4, "selfLearning": 2},
                                "sourcePage": 46,
                                "theoryTopics": [
                                    {"topicId": "IIMD-DEV-T-18-01", "name": "Introduction of Jenkins"},
                                    {"topicId": "IIMD-DEV-T-18-02", "name": "Installing Jenkins"},
                                    {"topicId": "IIMD-DEV-T-18-03", "name": "Creating simple jobs"},
                                    {"topicId": "IIMD-DEV-T-18-04", "name": "CI/CD pipeline using Jenkins"},
                                    {"topicId": "IIMD-DEV-T-18-05", "name": "Integrating Jenkins with GitHub"},
                                    {"topicId": "IIMD-DEV-T-18-06", "name": "Integrating Jenkins with Docker"}
                                ],
                                "labTasks": [
                                    {
                                        "taskId": "IIMD-DEV-L-18-01",
                                        "description": "Create a C program to take input from the user and test it. Then create an image using Docker file. Test image by the running container. Then push the image to the docker hub repository. Then also export the image in a 'cprog-back.tar' file",
                                        "parameters": {
                                            "source": "C program with user input",
                                            "exportFile": "cprog-back.tar",
                                            "registry": "Docker Hub"
                                        }
                                    },
                                    {
                                        "taskId": "IIMD-DEV-L-18-02",
                                        "description": "Create a CI/CD pipeline using Jenkins, Docker, and GitHub to automate the web by using the NGINX image",
                                        "toolsAndTech": ["Jenkins", "Docker", "GitHub", "NGINX"]
                                    },
                                    {
                                        "taskId": "IIMD-DEV-L-18-03",
                                        "description": "Create a CI/CD pipeline using Jenkins, Docker, and GitHub to automate the web by using the httpd image",
                                        "toolsAndTech": ["Jenkins", "Docker", "GitHub", "httpd"]
                                    }
                                ]
                            },
                            {
                                "sessionId": "CMCE-IIMD-DEV-S20-21",
                                "sessionNumber": "Sessions 20 & 21: AWS",
                                "hours": {"theory": 4, "lab": 5, "selfLearning": 3},
                                "sourcePage": 46,
                                "theoryTopics": [
                                    {"topicId": "IIMD-DEV-T-20-01", "name": "Introduction to AWS"},
                                    {"topicId": "IIMD-DEV-T-20-02", "name": "Services provided by AWS: EC2, Lambda, S3"},
                                    {"topicId": "IIMD-DEV-T-20-03", "name": "Introduction Virtual Private Cloud (VPC) Setup"}
                                ],
                                "labTasks": [
                                    {"taskId": "IIMD-DEV-L-20-01", "description": "Create AWS EC2 instance"},
                                    {"taskId": "IIMD-DEV-L-20-02", "description": "Create AWS Lambda"},
                                    {"taskId": "IIMD-DEV-L-20-03", "description": "Create AWS S3 bucket"},
                                    {"taskId": "IIMD-DEV-L-20-04", "description": "Create AWS VPC"},
                                    {
                                        "taskId": "IIMD-DEV-L-20-05",
                                        "description": "Create a new VPC by the name ditiss-lab with public & private subnet. Assign network address as 172.20.0.0/16. Assign 172.20.5.0/24 to the public and 172.20.10.0/24 to the private subnet. Create one instance and connect to a private subnet. Create one instance and connect to the public subnet. Install httpd on the private instance and check with curl from the public connected instance",
                                        "parameters": {
                                            "vpcName": "ditiss-lab",
                                            "cidrBlock": "172.20.0.0/16",
                                            "publicSubnet": "172.20.5.0/24",
                                            "privateSubnet": "172.20.10.0/24",
                                            "workload": "httpd on private instance, verify via curl from public instance"
                                        }
                                    }
                                ]
                            },
                            {
                                "sessionId": "CMCE-IIMD-DEV-S22-23",
                                "sessionNumber": "Sessions 22 & 23: Container Orchestration",
                                "hours": {"theory": 5, "lab": 5, "selfLearning": 3},
                                "sourcePage": 46,
                                "theoryTopics": [
                                    {"topicId": "IIMD-DEV-T-22-01", "name": "Container Orchestration: Kubernetes, Docker swarm"},
                                    {"topicId": "IIMD-DEV-T-22-02", "name": "Micro Service Deployment"}
                                ],
                                "labTasks": [
                                    {
                                        "taskId": "IIMD-DEV-L-22-01",
                                        "description": "Create a new docker image using NGINX. Push it to docker hub. Create a service on docker swarm. Keep initial replicas as 1 and then increase the replicas to 10. Reduce the replicas to 2. Create a new image by modifying 'index.html'. Push to docker hub and then update the service for a new image",
                                        "parameters": {
                                            "orchestrator": "Docker Swarm",
                                            "image": "NGINX",
                                            "initialReplicas": 1,
                                            "scaleUp": 10,
                                            "scaleDown": 2,
                                            "rollingUpdate": "modified index.html image"
                                        }
                                    },
                                    {"taskId": "IIMD-DEV-L-22-02", "description": "Do the above using Kubernetes", "toolsAndTech": ["Deployment", "kubectl scale", "kubectl set image", "rolling-update"]},
                                    {"taskId": "IIMD-DEV-L-22-03", "description": "Configure a Linux as a Master node using Kubernetes and make 2 to 3 worker node clusters", "toolsAndTech": ["kubeadm init", "kubeadm join", "calico / flannel CNI"]}
                                ]
                            },
                            {
                                "sessionId": "CMCE-IIMD-DEV-S24-25",
                                "sessionNumber": "Sessions 24 & 25: Ansible",
                                "hours": {"theory": 3, "lab": 5, "selfLearning": 2},
                                "sourcePage": 47,
                                "theoryTopics": [
                                    {"topicId": "IIMD-DEV-T-24-01", "name": "Introduction to Ansible and Configuration Management"},
                                    {"topicId": "IIMD-DEV-T-24-02", "name": "Setting Up Ansible Environment"},
                                    {"topicId": "IIMD-DEV-T-24-03", "name": "Ansible Playbooks and YAML Basics"},
                                    {"topicId": "IIMD-DEV-T-24-04", "name": "Managing Ansible Inventory"},
                                    {"topicId": "IIMD-DEV-T-24-05", "name": "Ansible Roles and Reusability"}
                                ],
                                "labTasks": [
                                    {
                                        "taskId": "IIMD-DEV-L-24-01",
                                        "description": "Setting Up Ansible Environment: Install Ansible on a local machine or a virtual machine, Configure SSH keys for password less authentication to a target node, Verify the setup by running the ansible -m ping all command",
                                        "toolsAndTech": ["ansible", "ssh-copy-id", "ansible -m ping all"]
                                    },
                                    {
                                        "taskId": "IIMD-DEV-L-24-02",
                                        "description": "Writing and Executing Ansible Playbooks: Create a simple Ansible playbook to install and start a web server (e.g., Apache or Nginx) on a target node, Use the playbook to ensure the web server is running and serving a default webpage, Verify the setup by accessing the webpage from a browser",
                                        "toolsAndTech": ["YAML playbook", "yum / apt module", "service / systemd module", "copy / template module"]
                                    },
                                    {
                                        "taskId": "IIMD-DEV-L-24-03",
                                        "description": "Managing Ansible Inventory and Roles: Create a static inventory file listing multiple target node, Develop a role to install and configure a database server (e.g., MySQL or PostgreSQL), Apply the role using an Ansible playbook to deploy the database server on one of the target nodes listed in the inventory",
                                        "toolsAndTech": ["inventory hosts file", "ansible-galaxy init", "roles structure (tasks, vars, handlers, templates)"]
                                    }
                                ]
                            },
                            {
                                "sessionId": "CMCE-IIMD-DEV-S26-27",
                                "sessionNumber": "Sessions 26 & 27: Terraform",
                                "hours": {"theory": 3, "lab": 5, "selfLearning": 3},
                                "sourcePage": 47,
                                "theoryTopics": [
                                    {"topicId": "IIMD-DEV-T-26-01", "name": "Introduction to Infrastructure as Code (IaC) and Terraform"},
                                    {"topicId": "IIMD-DEV-T-26-02", "name": "Setting Up the Terraform Environment"},
                                    {"topicId": "IIMD-DEV-T-26-03", "name": "Writing and Organizing Terraform Configuration Files"},
                                    {"topicId": "IIMD-DEV-T-26-04", "name": "Terraform State Management"},
                                    {"topicId": "IIMD-DEV-T-26-05", "name": "Terraform Modules and Reusability"}
                                ],
                                "labTasks": [
                                    {
                                        "taskId": "IIMD-DEV-L-26-01",
                                        "description": "Setting Up the Terraform Environment: Install Terraform on a local machine, Configure AWS credentials for Terraform to interact with AWS services, Create and apply a basic Terraform configuration to provision an EC2 instance in AWS",
                                        "toolsAndTech": ["terraform init", "terraform plan", "terraform apply", "aws provider", "aws_instance"]
                                    },
                                    {
                                        "taskId": "IIMD-DEV-L-26-02",
                                        "description": "Writing and Organizing Terraform Configuration Files: Write a Terraform configuration file to provision a VPC, subnet, and an EC2 instance within the subnet, Use variables and outputs to make the configuration more dynamic and reusable, Apply the configuration and verify the resources are created in AWS",
                                        "toolsAndTech": ["variables.tf", "outputs.tf", "aws_vpc", "aws_subnet", "aws_security_group"]
                                    },
                                    {
                                        "taskId": "IIMD-DEV-L-26-03",
                                        "description": "Terraform State Management and Modules: Create a Terraform module for provisioning an EC2 instance with a security group, Use the module in a Terraform configuration to provision multiple EC2 instances in different subnets, Manage the Terraform state using a remote backend (e.g., AWS S3) to enable collaboration and state sharing",
                                        "toolsAndTech": ["terraform modules", "s3 backend", "dynamodb state locking", "terraform.tfstate"]
                                    }
                                ]
                            }
                        ]
                    }
                ]
            }
        ]
    }
    
    out_path = Path('/home/mayur/Music/AntigravityCOSA/audit/official-cmce-syllabus.json')
    out_path.write_text(json.dumps(model, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f"Generated {out_path} ({out_path.stat().st_size} bytes)")

if __name__ == '__main__':
    generate_model()
