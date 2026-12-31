# PGCP-ITISS Official CMCE Syllabus Specification
**Authoritative Source Document**: `PGCP-ITISS Syllabus and Evaluation Guidelines Aug 2026.pdf`  
**Issuing Authority**: Centre for Development of Advanced Computing (C-DAC), ACTS Pune  
**Target Examination**: Centralised Mid-Course Examination (CMCE)  
**Academic Batch**: August 2026  
**Auditor & Analyst**: Senior Academic Curriculum Analyst & Quality Assurance Lead  
**Verification Date**: October 25, 2026  

---

## Executive Summary & Examination Framework

The Centralised Mid-Course Examination (CMCE) for the Post Graduate Certificate Programme in IT Infrastructure, Systems and Security (PGCP-ITISS) comprises four mandatory technical modules evaluated approximately three months into the programme.

According to the official **Marks Distribution** specification (Page 59 of the authoritative document):

| Module Code | Official Module Title (Source Text) | Theory Hours | Lab Hours (Official Table) | Lab / SL Breakdown (Syllabus Header) | Total Hours | Questions in CE | CE Marks | Lab Marks | IA Marks | Total Marks |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **ITISS01** | Fundamentals of Computer Networks | 40 | 80 | 40 L + 40 SL | 120 | 40 | 40 | 40 | 20 | 100 |
| **ITISS02** | Concepts of Operating System and Administration | 90 | 120 | 90 L + 30 SL | 210 | 40 | 40 | 40 | 20 | 100 |
| **ITISS03** | Advanced Programming Concepts | 30 | 60 | 40 L + 20 SL | 90 | 40 | 40 | 40 | 20 | 100 |
| **ITISS04** | IT Infrastructure Management & DevOps | 50 | 70 | 40 L + 30 SL | 120 | 40 | 40 | 40 | 20 | 100 |
| **TOTAL** | **CMCE Aggregate** | **210** | **330** | **210 L + 120 SL** | **540** | **160** | **160** | **160** | **80** | **400** |

> [!NOTE]
> **Hour Allocation Aggregation Rule**: In the syllabus section headers, hours are partitioned into Theory (T), Laboratory (L), and Self-Learning (SL). In the official Marks Distribution table (p. 59), C-DAC aggregates Lab (L) and Self-Learning (SL) under the single column "Lab". Both representations are preserved faithfully throughout this audit.

---

## Module 1: Fundamentals of Computer Networks (ITISS01)
- **Source PDF Page Boundaries**: Pages 2 to 5 (4 pages)
- **Official Module Title**: `Fundamentals of Computer Networks`
- **Duration**: 120 Hours: 40 Theory (T) + 40 Lab (L) + 40 Self-Learning (SL)
- **Course Objective**: "To introduce the student to fundamentals of computers and networks"
- **Evaluation Method**: Theory exam – 40%, Lab exam – 40%, Internal Assessment – 20%
- **Course Materials**:
  - **Text book**: *Data Communications and Networking*, Behrouz A. Forouzan, McGraw Hill

### Detailed Session Breakdown

#### Sessions 1 & 2: (4T + 4L + 4SL)
- **Theory**:
  - Internetworking
  - OSI model
  - Ethernet
  - Wireless Networking
- **Lab**:
  - Difference between UTP & STP
  - Write categories of cables
  - e in CAT5e *(Review Note: Technical study of "enhanced" specifications in CAT5e cabling standards)*

#### Session 3: (2T + 2L + 2SL)
- **Theory**:
  - Internet Protocol
  - TCP/IP model
- **Lab**:
  - IP
  - TCP/IP Model
  - Write a difference between TCP & UDP

#### Sessions 4 & 5: (4T + 4L + 4SL)
- **Theory**:
  - IP Subnetting & variable Length Subnet Masking *(VLSM)*
- **Lab**:
  - Subnetting
  - Determine the network and host part of `192.168.5.85 /24`, `10.128.240.50/30` address
  - Divide the network as per following requirement `192.168.1.0/24`:
    - a) Subnet 1 = 28 hosts
    - b) Subnet 2 = 52 hosts
    - c) Subnet 3 = 15 hosts
    - d) Subnet 4 = 5 hosts

#### Session 6: (2T + 2L + 2SL)
- **Theory**:
  - Router IOS & Security Device Manager
- **Lab**:
  - Subnet the Class C IP Address `195.1.1.0` so that you have 10 subnets each with a maximum 12 hosts on each subnet. List the Address on host 1 on subnet 0, 1, 2, 3, 10
  - Divide the network to find 500 hosts in each subnet `152.152.0.0 /16`

#### Session 7: (2T + 2L + 2SL)
- **Theory**:
  - Managing an Internetworking Router
- **Lab**:
  - Working with Router Booting, configuration registers, Router IOS, Telnet, Resolving Hostname, Debugging

#### Session 8: (2T + 2L + 2SL)
- **Theory**:
  - Static Routing
  - Dynamic Routing
  - Routing Protocols
- **Lab**:
  - Dynamic Routing
  - Static Routing
  - Routing Protocols

#### Sessions 9 & 10: (4T + 6L + 4SL)
- **Theory**:
  - Implementing of Routing Protocols
- **Lab**:
  - Implementation of Static Routing, RIP, IGRP, EIGRP, OSPF

#### Session 11: (2T + 2L + 2SL)
- **Theory**:
  - Layer 2 switching
  - Spanning Tree Protocol (STP)
  - Write types of Spanning Tree Protocol (STP).
  - priority number of Spanning Tree Protocol (STP)
- **Lab**:
  - Configuration of switch, STP
  - Create the following topology for STP and configure a specific switch as root bridge by changing priority number
  - disable Spanning Tree Protocol (STP)

#### Session 12: (2T + 2L + 2SL)
- **Theory**:
  - Virtual LANs
  - Inter-VLAN
- **Lab**:
  - Configure, verify, and troubleshoot VLANs (normal/extended range) spanning multiple switches, inter-VLAN routing
  - Create following topology where Switch 1 is Server mode and switch 2,3,4,5 are client mode. Use network `192.168.10.0 /24`:
    - Transfer the VLAN info from server to all clients
    - Assign VLAN as mention in the topology
    - PC’s in having same VLAN should ping each other
  - Create following topology where Switch 1 is Server mode and switch 2,4, are client mode. Use network `192.168.1.0 /24`:
    - Transfer the VLAN info from server to all clients.
    - Assign VLAN as mention in the topology
    - PC’s in having same VLAN should ping each other
    - Configured switch 3 in transfer mode and transfer VLAN info to switch 4

#### Sessions 13 & 14: (4T + 4L + 4SL)
- **Theory**:
  - Infrastructure Security
  - ACL
  - TACACS+
  - RADIUS
- **Lab**:
  - Configure, verify, and troubleshoot port security, describe common access layer threat mitigation, Configure, verify, and troubleshoot IPv4 and IPv6 access list for traffic filtering techniques
  - Verify ACLs using the APIC-EM Path Trace ACL analysis tool
  - Configure, verify, and troubleshoot basic device hardening
  - Describe device security using AAA with TACACS+ and RADIUS

#### Sessions 15 & 16: (4T + 4L + 4SL)
- **Theory**:
  - NAT
  - IPV6
- **Lab**:
  - NAT configuration, Configuring Routers with IPv6

#### Session 17: (2T + 2L + 2SL)
- **Theory**:
  - WAN Technologies
  - PPP & MLPPP
  - PPPoE
- **Lab**:
  - Configure and verify PPP and MLPPP on WAN interfaces using local authentication
  - Configure, verify, and troubleshoot PPPoE client-side interfaces using local authentication, Configure, verify, and troubleshoot GRE tunnel connectivity
  - Configure and verify single-homed branch connectivity using eBGP IPv4 (limited to peering and route advertisement using Network command only)

#### Session 18: (2T + 2SL)
- **Theory**:
  - Introduction to SDN
  - Overview and Architecture of SDN
  - Control plane vs data plane
  - Scalability (Data Centres, Service provider networks, ISP Automation)
  - Reliability (QoS, and Service Availability)
  - Consistency (Configuration management, and Access Control Violations)
  - Opportunities and Challenges
- **Lab**: None allocated

#### Session 19: (2T + 2SL)
- **Theory**:
  - Virtual networking
  - Virtual Switches
  - Use-cases (Network Access Control, Virtual Customer Edge, Datacentre Optimization)
- **Lab**: None allocated

#### Session 20: (2T + 4L + 2SL)
- **Theory**:
  - Introduction to Mininet
  - SDN Simulation
- **Lab**:
  - Installing Mininet
  - Create Linear Topology
  - Create Tree Topology
  - Ping Test

---

## Module 2: Concept of Operating Systems and Administration (ITISS02)
- **Source PDF Page Boundaries**: Pages 6 to 13 (8 pages)
- **Official Module Title**: `Concept of Operating Systems and Administration` *(Table on page 59 records: `Concepts of Operating System and Administration`)*
- **Duration**: 210 Hours: 90 Theory (T) + 90 Lab (L) + 30 Self-Learning (SL)
- **Course Objective**: "To introduce the student to concepts of Operating Systems & Administration."
- **Evaluation Method**: Theory exam – 40%, Lab exam – 40%, Internal Assessment– 20%
- **Course Materials**:
  - **Text book**: *Linux All-In-One for Dummies*, by Emmett Dulaney (Wiley)
  - **Reference books**:
    1. *Windows Server 2016 R2* by Brian Svidergol, Vladimir Meloski
    2. *Windows Server 2022 Administration Fundamentals* by Bekim Dauti
- **Special Instruction Note**: "Encourage candidates to implement lab using scripts"

### Sub-Module Breakdown
1. **Windows Operating System and Security Issue**: 95 Hours: 40 Theory (T) + 40 Lab (L) + 15 Self-Learning (SL) (Sessions 1 to 20, Pages 6-8)
2. **Linux Operating System and Security**: 115 Hours: 50 Theory (T) + 50 Lab (L) + 15 Self Learning (SL) (Sessions 1 to 25, Pages 9-13)

---

### Part A: Windows Operating System and Security Issue (95 Hours: 40T + 40L + 15SL)

#### Sessions 1 & 2: (4T + 4L)
- **Theory**:
  - Overview of windows operating system
  - Installation of windows operating system (Windows Server 2019 or 2022)
- **Lab**:
  - Install, upgrade, and migrate servers and workloads
  - Create, manage, and maintain images for deployment

#### Session 3: (2T + 2L + 3SL)
- **Theory**:
  - Concept of Windows Server Backup (WSB)
- **Lab**:
  - Implement Windows Server Backup (WSB)
    - How system state backup could help recover AD

#### Sessions 4 & 5: (4T + 4L)
- **Theory**:
  - Implementation, planning and maintaining of active directory infrastructure
  - Active Directory Domain Services (ADDS)
  - Flexible Single Master Operations (FSMO) Roles
- **Lab**:
  - Implementing and administering Active Directory
  - User accounts and groups in an Active Directory Domain
  - Implementing an Active Directory Domain Services (ADDS)
  - Domain Controller (DC)
  - Additional Domain Controller (ADC)
  - Client (Windows 10/11)
  - Member Server (MS)

#### Sessions 6 & 7: (4T + 4L + 3SL)
- **Theory**:
  - Configuring DNS
  - Implement DHCP
  - IP Address Management (IPAM)
- **Lab**:
  - Configuration of DNS server
  - Install and configure DHCP
  - Manage and maintain DHCP
  - Implement and Maintain IP Address Management (IPAM)

#### Sessions 8 & 9: (4T + 4L)
- **Theory**:
  - Local Policies
  - Group Policies
  - Active Directory Backup and Restore
- **Lab**:
  - Implement Local policies & Group policies
  - Perform Active Directory Backup

#### Session 10: (2T + 2L)
- **Theory**:
  - Concept of IIS Web Server
- **Lab**:
  - Implement of IIS Web Server

#### Session 11: (2T + 2L + 3SL)
- **Theory**:
  - Concept of Core and Distributed Network Solutions
- **Lab**:
  - Implement IPv4 and IPv6 addressing
  - Implement Distributed File System (DFS) and Branch Office solutions

#### Session 12: (2T + 2L)
- **Theory**:
  - Concept of Windows Deployment Service (WDS)
- **Lab**:
  - Deploying Windows 10/11 using WDS

#### Sessions 13 & 14: (4T + 4L)
- **Theory**:
  - Implement Hyper-V
  - Configure disks and volumes
  - Implement server storage
  - Implement data deduplication
- **Lab**:
  - Install and configure Hyper-V
  - Configure virtual machine (VM) setting

#### Session 15: (2T + 2L)
- **Theory**:
  - Concept of File Server Resource Manager (FSRM)
- **Lab**:
  - Implement File Server Resource Manager (FSRM)

#### Session 16: (2T + 2L + 3SL)
- **Theory**:
  - Concept of Network Policy Server (NPS)
- **Lab**:
  - Implement Network Policy Server (NPS)

#### Session 17: (2T + 2L)
- **Theory**:
  - Concept of Network Load Balancing (NLB)
  - Troubleshooting
- **Lab**:
  - Implement of Network Load Balancing (NLB)
  - Maintenance and troubleshooting
  - Introduction to Microsoft Windows 10 & 11 security
  - Security issues at the Active Directory level
  - Evaluating and analyzing workstation security
  - Securing Windows services

#### Session 18: (2T + 2L)
- **Theory**:
  - Concept of Exchange server
- **Lab**:
  - Installing and implementing of Exchange Server

#### Sessions 19 & 20: (4T + 4L + 3SL)
- **Theory**:
  - Windows Power Shell
- **Lab**:
  - Windows Power Shell Technology Background and Overview
  - Power shell Error Handling and Debugging
  - Windows Administration using power shell
  - Background Jobs and Remote Administration
  - Windows Power Shell Tips & Re-Using Scripts and Functions

---

### Part B: Linux Operating System and Security (115 Hours: 50T + 50L + 15SL)

#### Sessions 1 & 2: (4T + 4L)
- **Theory**:
  - Introduction to Linux
  - The Linux File System
  - Working with Files and Directories
  - Getting Started to Linux
  - Revision of basic Commands
  - Access control list and chmod command
  - chown and commands
  - Network Commands like telnet, ftp, ssh, and sftp, finger
  - Use of secondary storage devices (Like: - Hard disk, Floppy, CDROM) in Linux environment and formatting of these devices
- **Lab**:
  - Getting Acquainted with the Linux Environment
  - Use various commands in Linux system:
    - `ls`, `cp`, `mv`, `lpr`, `sort`, `grep`, `cat`, `tac`, `more`, `head`, `tail`, `man`, `whatis`, `whereis`, `locate`, `find`, `diff`, `file`, `rm`, `mkdir`, `rmdir`, `cd`, `pwd`, `ln` and `ln -s`, `gzip` and `gunzip`, `zip` and `unzip`, `tar` and its variants, `zcat`, `cal`, `bc` and `bc -l`, `banner date`, `time`, `wc`, `touch`, `echo`, `who`, `finger`, `w`, `whoami`, `who am i`, `alias`, `unalias`, `touch`, `push`, `pop`, `jobs`, `ps`, etc.

#### Sessions 3 & 4: (4T + 4L + 3SL)
- **Theory**:
  - Installation of Linux
  - The interactive Anaconda installer
  - A hands-free method of installation
  - Understanding the boot procedure
  - Configuring the GRUB boot loader
  - The Initial RAM Disk
  - Understanding run levels
  - Repository & Package Management (RPM & DEB)
- **Lab**:
  - Installation of Linux, configuring Boot Loader, Yellow dog updater configuration *(YUM)*

#### Session 5: (2T + 2L)
- **Theory**:
  - Shutdown and Installation concepts
  - Kick Start Configuration & Customization
  - Deployment using Kickstart
  - User administration
- **Lab**:
  - Installation of basic packages, configuring Kickstart, User Administration

#### Session 6: (2T + 2L)
- **Theory**:
  - Network address Ipv4/Ipv6
  - Using OpenSSH for network communications
  - Using VNC for network communication
  - Network Authentication
- **Lab**:
  - Configuring Network address, OpenSSH, VNC

#### Session 7: (2T + 2L + 3SL)
- **Theory**:
  - User & Group Management
- **Lab**:
  - User & Group Management

#### Session 8: (2T + 2L)
- **Theory**:
  - Disk management
- **Lab**:
  - Fdisk, gdisk, LVM

#### Session 9: (2T + 2L)
- **Theory**:
  - Network Implementation & print services
- **Lab**:
  - Network Implementation & print services

#### Session 10: (2T + 2L)
- **Theory**:
  - Services Management
  - System Configuration Files
- **Lab**:
  - Working with System configuration files, NIS Configuration

#### Session 11: (2T + 2L + 3SL)
- **Theory**:
  - Patches
  - System Management
  - X configuration server
- **Lab**:
  - Working with patch management, X configuration

#### Session 12: (2T + 2L)
- **Theory**:
  - Configuration of DNS
- **Lab**:
  - Configuration of DNS

#### Session 13: (2T + 2L)
- **Theory**:
  - Introduction to Configuring Services
  - Setting up an NFS server
  - Setting up an FTP server
- **Lab**:
  - Configuring NFS

#### Session 14: (2T + 2L)
- **Theory**:
  - The Samba Server: networking with Windows system
  - Configuring a DHCP server
  - Configuring a DNS server
- **Lab**:
  - Configuring Samba, DHCP Server, DNS Server

#### Session 15: (2T + 2L)
- **Theory**:
  - Configuring the Apache web server
  - Apache security & Virtual Hosting
- **Lab**:
  - Configuring Apache Web Server, Virtual hosting

#### Session 16: (2T + 2L + 3SL)
- **Theory**:
  - Understanding e-mail delivery
  - Postfix Mail Server
  - Dovecot: an IMAP and POP server
  - Squirrel Mail Web Client
- **Lab**:
  - Configuring Postfix, Dovecot, Squirrel Mail

#### Session 17: (2T + 2L)
- **Theory & Lab**:
  - Introduction to Performance Tuning
  - Maintenance and troubleshooting
  - The Threat Model and Protection Methods

#### Session 18: (2T + 2L)
- **Theory & Lab**:
  - Basic Service Security
  - Logging and NTP
  - BIND and DNS Security

#### Session 19: (2T + 2L)
- **Theory**:
  - Network Authentication: LDAP & NIS
  - Apache Clustering
  - Load Balancer
- **Lab**:
  - Configure and implement of LDAP
  - Configure and implement of NIS
  - Configure NTP server for time synchronization on local network

#### Session 20: (2T + 2L)
- **Theory & Lab**:
  - Virtual Machine management
  - Virtual machine Network Configuration

#### Sessions 21 & 22: (4T + 4L)
- **Theory**:
  - Introduction to BASH Command Line Interface (CLI) Error Handling
  - Debugging & Redirection of scripts
  - Control Structure, Loop
  - Variable & String
  - Conditional Statement Regular Expressions
- **Lab**:
  - Working to automate bash commands using bash scripts
  - Bash script using loops, Strings, regular expressions

#### Session 23: (2T + 2L)
- **Theory**:
  - Automate Task Using Bash Script
  - Security patches
- **Lab**:
  - Working to automate bash commands using bash scripts

#### Session 24: (2T + 2L)
- **Theory**:
  - Logging & Monitoring using script
- **Lab**:
  - Working to automate bash commands using bash scripts

#### Session 25: (2T + 2L + 3SL)
- **Theory & Lab Scenario**:
  - **Scenario**:
    > "XYZ Technologies has deployed a Linux server hosting multiple services. Following a system update, users have reported several issues:  
    > o The company website is inaccessible  
    > o Remote SSH access is failing for some users  
    > o A shared directory is not accessible  
    > o A backup script is failing to execute  
    > As the Linux Administrator, identify and resolve the issues"
  - **Lab Deliverables**:
    - Diagnose Apache service and restore web access
    - Verify SSH configuration and user authentication
    - Correct file permissions and ACLs for the shared directory
    - Debug the provided Bash backup script
    - Review relevant system logs to identify the root cause
    - Validate that all services are functioning correctly

---

## Module 3: Advanced Programming Concepts (ITISS03)
- **Source PDF Page Boundaries**: Pages 14 to 17 (4 pages)
- **Official Module Title**: `Advanced Programming Concepts`
- **Duration**: 90 Hours: 30 Theory (T) + 40 Lab (L) + 20 Self-Learning (SL)
- **Course Objective**: "To develop students with the ability to efficiently automate tasks, manage data using Python and MYSQL."
- **Prerequisites**: "Basics of Computer Fundamentals and Database"
- **Evaluation Method**: Theory exam - 40%, Lab exam - 40%, Internal Assessment - 20%
- **Course Materials**:
  - **Text book**: *Learning with Python* by Allen Downey / Wiley
  - **Reference book**: *Python for Unix and Linux System Administration*

> [!IMPORTANT]
> **Complete Scope Verification**: ITISS03 consists strictly of two components:
> 1. **Section A: MySQL** (Sessions 1 to 5, Pages 14-15)
> 2. **Section B: Python** (Sessions 6 to 15, Pages 15-17)  
> **There is NO C programming language, C syntax, C pointers, or C structures in this module's syllabus.**

### Section A: MySQL: (10T + 12L + 8 SL)

#### Session 1: (2T + 2L + 2SL)
- **Theory**:
  - Concepts of databases, tables, and schemas
  - Syntax and examples for creating databases
  - Best practices for organizing and naming databases
  - Syntax and examples for dropping databases
- **Lab**:
  - Create a MYSQL user
  - Create a database add tables and then add data into those tables
  - Delete/Modify a Table or Database

#### Sessions 2 & 3: (4T + 6L + 2SL)
- **Theory**:
  - Writing SELECT statements to fetch data
  - Using WHERE clause for filtering data
  - Sorting data using ORDER BY
  - Basic JOIN operations to combine data from multiple tables
- **Lab**:
  - Write SELECT statements to retrieve specific data from a database
  - Use WHERE clauses to filter data and extract relevant information
  - Apply ORDER BY clauses to sort retrieved data for analytical purposes

#### Sessions 4 & 5: (4T + 4L + 4SL)
- **Theory**:
  - Using aggregate functions (SUM, COUNT, AVG)
  - GROUP BY and HAVING clauses for grouped data
  - Subqueries and nested queries
- **Lab**:
  - Utilize aggregate functions (SUM, COUNT, AVG) to perform calculations on dataset columns
  - Employ GROUP BY clauses to group data based on specified criteria
  - Use HAVING clauses to filter grouped data based on aggregate conditions

---

### Section B: Python: (20T + 28L + 12 SL)

#### Session 6: (2T + 2L)
- **Theory**:
  - Installing Python
  - Your First Python Program
  - Declaring Functions
  - Overview of Objects
  - Indenting Code
  - Native Data types
- **Lab**:
  - Try to install Python in windows and Linux (if by default not installed)
  - Program on Datatypes
  - Make small program to print Hello Word *(Review Note: Source retains typo "Hello Word")*
  - Make a script file in Python and run that script
  - Take an input from user while running the program and print the output
  - Use for/while loop and If-else condition in program

#### Sessions 7 & 8: (4T + 4L + 2SL)
- **Theory**:
  - Introducing Dictionaries
  - Defining Dictionaries
  - Modifying Dictionaries
  - Deleting Items from Dictionaries
  - Introducing Lists
  - Defining Lists
  - Adding Elements to Lists
  - Searching Lists
  - Deleting List Elements
  - Using List Operators
- **Lab**:
  - Create a dictionary, print that dictionary
  - Use for/while loop while running the program
  - Insert/delete an item in dictionary

#### Session 9: (2T + 2L + 2SL)
- **Theory**:
  - Introducing Tuples
  - Declaring variables
  - Referencing Variables
  - Assigning Multiple Values at Once
  - Joining Lists and Splitting Strings
  - Introduction to Set
- **Lab**:
  - Create a tuple, print that tuple
  - Use for/while loop while running the program
  - Insert/delete an item in tuple

#### Session 10: (2T + 2L + 2SL)
- **Theory**:
  - Optional and Named Arguments
  - type, str, dir, and Other Built-In Functions
  - Object References
  - Socket with Python
- **Lab**:
  - Append/insert/extend/remove/sort/reverse a list
  - Append/insert/extend/remove/sort/reverse a string
  - Use Built-in functions

#### Session 11: (2T + 4L + 2SL)
- **Theory**:
  - Regular Expressions Using python
  - Scripting in Python
  - Functions and Functional Programming
- **Lab**:
  - Use regular expression to take a regular expression and search any pattern
  - Do all of these with the help of regular expression:
    - Match a single character except newline
    - Match a word
    - Match a single whitespace character
    - Match any non-whitespace character

#### Session 12: (2T + 3L)
- **Theory**:
  - Object Oriented Linux Environment
  - Classes, Objects and OOPS concepts
- **Lab**:
  - Do practice of memory management questions
  - To find out Current directory of a file
  - To find out all folders & files inside given folder
  - To find out absolute path and relative path
  - To check if a file or folder exists or not
  - To create/remove a Directory
  - To check the permissions

#### Sessions 13 & 14: (4T + 6L)
- **Theory**:
  - File Handling
  - Directory Access Permissions
  - Controls Socket
- **Lab**:
  - To read or write a file using python
  - Print everything written in a file
  - Count, lines of the file
  - Count, words of the file
  - To read a web page content

#### Session 15: (2T + 5L + 4SL)
- **Theory**:
  - Libraries (hashlibs, Shodan, datetime) *(Review Note: Source writes "hashlibs", standard library is hashlib)*
  - Servers and Clients Arch
  - Web Servers and Client scripting
  - Exploit Development techniques
  - Debugging basics
- **Lab**:
  - Create a socket between a server and a client then analyses and monitor all activities of client. *(Review Note: Source writes "analyses")*
  - Exploit using socket programming
  - Exploit analysis
  - Debugging

---

## Module 4: IT Infrastructure and Management and DevOps (ITISS04)
- **Source PDF Page Boundaries**: Pages 42 to 48 (7 pages)
- **Official Module Title**: `IT Infrastructure and Management and DevOps` *(Table on page 59 records: `IT Infrastructure Management & DevOps`)*
- **Duration**: 120 Hours: 50 Theory (T) + 40 Lab (L) + 30 Self-Learning (SL)
- **Course Objective**: "To develop students’ skills in IT infrastructure management, DevOps, cloud technologies, and infrastructure automation."
- **Evaluation Method**: Theory exam – 40%, Lab exam - 40%, Internal assessment – 20%
- **Course Materials**:
  - **Text book**: "No specific courseware for the module, faculty may share some course materials."

### Detailed Sub-Module Breakdown
1. **Section A: ITIM**: (10T + 3SL) (Sessions 1 to 5, Pages 42-43)
2. **Section B: DevOps**: (40T + 40L + 27SL) (Sessions 6 to 27, Pages 44-48)

---

### Section A: ITIM (10T + 3SL)

#### Subsection i: Introduction to ITIL

##### Session 1: (2T)
- **Theory**:
  - **Service Strategy**:
    - General strategy
    - Competition and market space
    - Service provider types
    - Service management as a strategic asset
    - Key process activities
    - Financial management
    - Service portfolio management
    - Demand management
    - Key roles and responsibilities of staff
- **Lab**: None allocated

##### Session 2: (2T)
- **Theory**:
  - **Service Design**:
    - Design of architecture, processes, policies, documentation, and allowing for future business requirements
    - Service Design Package (SDP)
    - Service catalog management
    - Service level management
    - Designing for capacity management
    - IT service continuity
    - Information Security
- **Lab**: None allocated

##### Session 3: (2T)
- **Theory**:
  - **Service Transition**:
    - Service Asset and Configuration Management
    - Transition Planning and Support
    - Release and deployment management
    - Change Management
    - Knowledge Management
    - key roles of staff
  - **Service Operation**:
    - Balancing conflicting goals (e.g. reliability Vs cost etc.)
    - Event management
    - Incident management
    - Problem management
    - Event fulfillment
    - Asset management
    - Service desk
    - Technical and application management
    - Key roles and responsibilities for staff
- **Lab**: None allocated

##### Session 4: (2T + 2SL)
- **Theory**:
  - **Continual Service Improvement (CSI)**:
    - Training and awareness
    - Ongoing scheduling
    - Roles created
    - Ownership assigned
- **Lab**: None allocated

#### Subsection ii: Data Center Management

##### Session 5: (2T + 1SL)
- **Theory**:
  - **Introduction**:
    - Data Center Architecture, Requirements & prerequisites
    - Required Physical Area for Equipment and Unoccupied Space
    - Required power to run all the devices
    - Required cooling and HVAC
    - Required Network bandwidth
    - Selecting a Geographic Location
    - Guidelines for Planning a Data Center
  - **Infrastructure in a Data Center**:
    - Modular Cabling Design
    - Points of Distribution
    - ISP Network Infrastructure and WAN Links
    - Network Operations Center and Monitoring
    - Data center physical security, Logical security, and cleaning
- **Lab**: None allocated

---

### Section B: DevOps (40 T + 40L + 27 SL)

#### Session 6: Basics of Virtualization (2T + 1 SL)
- **Theory**:
  - Introduction of virtualization
  - Virtualization types: type1, type2
  - Virtualization, Hardware Virtualization, Para-Virtualization, Cloning, Snapshot, and Template
- **Lab**: None allocated

#### Session 7: Storage Area Network (2T + 1SL)
- **Theory**:
  - Configuring a SAN (FreeNAS)
  - Using SAN for high availability
  - ZFS Volume Configuration
  - IP-Based Storage Communication
- **Lab**: None allocated

#### Session 8: Cloud Computing (2T + 3SL)
- **Theory**:
  - Introduction to Cloud
  - Cloud Computing, Cloud SPI Model, Cloud Computing Deployment Model (Public, Private, and Hybrid), Cloud Security (SLA and IAM).
  - Cloud architecture
  - Service models: IaaS, PaaS, SaaS
  - Services provided by Cloud (Compute, Database, Developer Tools, Storage, Media, Mobile, Web, Security, Integration, etc.)
  - Cloud development best practices
  - Learn how cloud API integration is done
- **Lab**: None allocated

#### Sessions 9 & 10: Infrastructure Provisioning using Chef and Puppet (4T + 4L + 2SL)
- **Theory**:
  - Chef Basics:
    - Chef Architecture
    - Chef installation
    - Chef Usage
  - Puppet Basics:
    - Puppet Architecture
    - Puppet Installation
    - Puppet Usage
- **Lab Assignment**:
  - Configuring Chef to perform infrastructure provisioning
  - Configuring Puppet to perform infrastructure provisioning

#### Session 11: Network Monitoring using Prometheus (2T + 4L + 2SL)
- **Theory**:
  - Prometheus and its concepts
  - Prometheus installation
  - Prometheus usage
  - Prometheus monitoring
- **Lab Assignment**:
  - Install and configure Prometheus on a Linux server
  - Monitor Linux systems using Node Exporter
  - Monitor Windows systems using Windows Exporter
  - Visualize system metrics using Prometheus Web UI

#### Sessions 12, 13, 14 & 15: DevOps and Docker (6T + 4L + 4SL)
- **Theory**:
  - Introduction to DevOps
  - CI/CD Pipelines
  - Docker concepts
  - Docker commands
  - Docker composes
  - Docker Networking
  - Volumes
  - Docker Compose
  - Tagging and pushing images to Docker hub
- **Lab Assignment**:
  - Create an httpd container running on port 8000. Name the container as `web5`. Do not map any directory. Create an "index.html" file & copy this file inside the container and check if the website displays your webpage. Again, modify the "index.html" file and copy it inside the container, and check if the website is updated or not
  - Create a C program(exe). Test the program on-base machine. Then create an image using Docker file to execute this exe program. Give image name as "Name: v1"
  - Try the above with a program that requires user input

#### Sessions 16 & 17: Git and GitHub (3T + 4L + 1SL)
- **Theory & Lab**:
  - **Introduction**:
    - Introduction to Git
    - Core Concepts
    - Going Command Line
  - **Basic Git workflow with GitHub**:
    - Welcome to GitHub
    - Setup the Project Folder
    - Git Configuration (User Name and Email)
    - Copy the Repository from GitHub to Your Local Computer (git clone)
    - The First Commit
    - Publishing Changes back to GitHub (push)

#### Sessions 18 & 19: Jenkins (4T + 4L + 2SL)
- **Theory**:
  - Introduction of Jenkins
  - Installing Jenkins
  - Creating simple jobs
  - CI/CD pipeline using Jenkins
  - Integrating Jenkins with GitHub
  - Integrating Jenkins with Docker
- **Lab Assignment**:
  - Create a C program to take input from the user and test it. Then create an image using Docker file. Test image by the running container. Then push the image to the docker hub repository. Then also export the image in a "cprog-back.tar" file
  - Create a CI/CD pipeline using Jenkins, Docker, and GitHub to automate the web by using the NGINX image
  - Create a CI/CD pipeline using Jenkins, Docker, and GitHub to automate the web by using the httpd image

#### Sessions 20 & 21: AWS (4T + 5L + 3SL)
- **Theory**:
  - Introduction to AWS
  - Services provided by AWS: EC2, Lambda, S3
  - Introduction Virtual Private Cloud (VPC) Setup
- **Lab Assignment**:
  - Create AWS EC2 instance
  - Create AWS Lambda
  - Create AWS S3 bucket
  - Create AWS VPC
  - Create a new VPC by the name `ditiss-lab` with public & private subnet. Assign network address as `172.20.0.0/16`. Assign `172.20.5.0/24` to the public and `172.20.10.0/24` to the private subnet. Create one instance and connect to a private subnet. Create one instance and connect to the public subnet. Install httpd on the private instance and check with curl from the public connected instance

#### Sessions 22 & 23: Container Orchestration (5T + 5L + 3SL)
- **Theory**:
  - Container Orchestration: Kubernetes, Docker swarm
  - Micro Service Deployment
- **Lab Assignments**:
  - Create a new docker image using NGINX. Push it to docker hub. Create a service on docker swarm. Keep initial replicas as 1 and then increase the replicas to 10. Reduce the replicas to 2. Create a new image by modifying "index.html". Push to docker hub and then update the service for a new image
  - Do the above using Kubernetes
  - Configure a Linux as a Master node using Kubernetes and make 2 to 3 worker node clusters

#### Sessions 24 & 25: Ansible (3T + 5L + 2SL)
- **Theory**:
  - Introduction to Ansible and Configuration Management
  - Setting Up Ansible Environment
  - Ansible Playbooks and YAML Basics
  - Managing Ansible Inventory
  - Ansible Roles and Reusability
- **Lab Assignments**:
  - **Setting Up Ansible Environment**:
    - Install Ansible on a local machine or a virtual machine
    - Configure SSH keys for password less authentication to a target node
    - Verify the setup by running the `ansible -m ping all` command
  - **Writing and Executing Ansible Playbooks**:
    - Create a simple Ansible playbook to install and start a web server (e.g., Apache or Nginx) on a target node
    - Use the playbook to ensure the web server is running and serving a default webpage
    - Verify the setup by accessing the webpage from a browser
  - **Managing Ansible Inventory and Roles**:
    - Create a static inventory file listing multiple target node
    - Develop a role to install and configure a database server (e.g., MySQL or PostgreSQL)
    - Apply the role using an Ansible playbook to deploy the database server on one of the target nodes listed in the inventory

#### Sessions 26 & 27: Terraform (3T + 5L + 3SL)
- **Theory**:
  - Introduction to Infrastructure as Code (IaC) and Terraform
  - Setting Up the Terraform Environment
  - Writing and Organizing Terraform Configuration Files
  - Terraform State Management
  - Terraform Modules and Reusability
- **Lab Assignments**:
  - **Setting Up the Terraform Environment**:
    - Install Terraform on a local machine
    - Configure AWS credentials for Terraform to interact with AWS services
    - Create and apply a basic Terraform configuration to provision an EC2 instance in AWS
  - **Writing and Organizing Terraform Configuration Files**:
    - Write a Terraform configuration file to provision a VPC, subnet, and an EC2 instance within the subnet
    - Use variables and outputs to make the configuration more dynamic and reusable
    - Apply the configuration and verify the resources are created in AWS
  - **Terraform State Management and Modules**:
    - Create a Terraform module for provisioning an EC2 instance with a security group
    - Use the module in a Terraform configuration to provision multiple EC2 instances in different subnets
    - Manage the Terraform state using a remote backend (e.g., AWS S3) to enable collaboration and state sharing

---

## Technical Analysis of the C-Language Phenomenon
A major critical question in this audit is: **Does C programming belong in the CMCE curriculum?**

1. **Syllabus Grounding**:
   - In Module 3 (**Advanced Programming Concepts**), the official syllabus specifies **only MySQL (Sessions 1-5)** and **Python (Sessions 6-15)**. The course objective states: *"To develop students with the ability to efficiently automate tasks, manage data using Python and MYSQL."*
   - C programming is **NOT** taught as a language, neither syntax, memory management, pointers, structures, nor file handling.
2. **Where "C" Appears in the Official Syllabus**:
   - The letter and concept of "C" appears in **only two specific labs** in Module 4 (**IT Infrastructure and Management and DevOps**):
     - *Session 12-15 Lab*: *"Create a C program(exe). Test the program on-base machine. Then create an image using Docker file to execute this exe program. Give image name as 'Name: v1'"*
     - *Session 18-19 Lab*: *"Create a C program to take input from the user and test it. Then create an image using Docker file. Test image by the running container. Then push the image to the docker hub repository. Then also export the image in a 'cprog-back.tar' file"*
   - In both cases, the C program is purely a **dummy compiled binary** used to demonstrate containerization (Docker) and CI/CD automation (Jenkins). It is NOT a study of C language constructs.
3. **Current Question-Bank Contamination**:
   - The existing website question bank assigns 452 questions to C categories: `C Language Fundamentals` (351), `C Structures & File Systems` (90), and `C Arrays, Pointers & Memory` (11).
   - Source-level audit shows that these 452 questions are **misclassified Python, DBMS, OS, Networking, and Python Exploit questions** (e.g., `print(True ** False / True)` or NTFS file systems).
   - **Conclusion**: C-language categories in the website are **curriculum artifacts** resulting from flawed keyword matching and must be permanently replaced with the authentic syllabus structure.
