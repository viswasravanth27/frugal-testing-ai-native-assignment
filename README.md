# Frugal Testing – AI-Native Software Engineering Internship Assignment

## Author

**Viswa Sravanth Volisetti**

B.Tech – Computer Science and Engineering  
GITAM University | 2027

- GitHub: https://github.com/viswasravanth27
- LinkedIn: https://www.linkedin.com/in/viswa-sravanth-volisetti-067456328/
- LeetCode: https://leetcode.com/u/GV2023004573/

---

## Project Overview

This repository contains my technical assignment for the **AI-Native Software Engineering Internship at Frugal Testing**.

The assignment explores practical software quality engineering, asynchronous browser automation, network fault injection, cryptographic API testing, Shadow DOM automation, AI-assisted engineering, debugging, and resilient system design.

---

## Key Features

- Asynchronous WebSocket interception.
- Fibonacci-based network latency injection.
- HTML5 Canvas pixel-based state detection.
- Dynamic coordinate calculation and validation.
- Hover, drag and click automation.
- Circuit-breaker failure containment and recovery.
- Structured corrupted-state validation.
- HMAC-SHA512 request authentication.
- Stateful replay protection.
- Tampered-request detection.
- Closed Shadow DOM traversal.
- Accessibility and semantic target identification.
- Dynamic class and selector-independent automation.
- AI-assisted software engineering and debugging.
- Technical analysis of test reliability and synchronization.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| JavaScript | Application and automation development |
| Node.js | Backend execution environment |
| Express.js | Local HTTP services and test environments |
| Playwright | Browser automation and testing |
| WebSocket | Real-time application communication |
| HTML5 Canvas | Dynamic visual state rendering |
| Node.js Crypto | HMAC-SHA512 authentication |
| Shadow DOM | Component isolation and automation testing |
| Chromium CDP | Browser-level inspection and automation |
| Markdown | Technical documentation |
| Git and GitHub | Version control |
| ChatGPT | AI-assisted development and debugging |

---

## Repository Structure

```text
frugal-testing-ai-native-assignment/
│
├── Section-A/
│   ├── Q1-Canvas/
│   │   ├── package.json
│   │   ├── package-lock.json
│   │   ├── playwright.config.js
│   │   ├── README.md
│   │   ├── server/
│   │   ├── public/
│   │   ├── tests/
│   │   └── artifacts/
│   │
│   ├── Q2-Crypto-Replay/
│   │   ├── package.json
│   │   ├── package-lock.json
│   │   ├── README.md
│   │   ├── server/
│   │   ├── tests/
│   │   └── artifacts/
│   │
│   └── Q3-Shadow-DOM/
│       ├── package.json
│       ├── package-lock.json
│       ├── README.md
│       ├── server/
│       ├── tests/
│       └── artifacts/
│
├── Section-B/
│   ├── Q4-Q20-Answers.md
│   └── Behavioral-Answers.md
│
├── Q21/
│   └── Q21_Technical_Article.md
│
├── .gitignore
└── README.md
```

---

# Prerequisites

- Node.js
- npm
- Git
- Visual Studio Code or another code editor
- Playwright
- Chromium browser

The projects were developed and tested using **Windows PowerShell and Node.js**.

> On Windows PowerShell, `npm.cmd` may be used instead of `npm` when PowerShell script execution restrictions prevent `npm.ps1` from running.

---

# Installation

Clone the repository:

```bash
git clone https://github.com/viswasravanth27/frugal-testing-ai-native-assignment.git
```

Navigate to the repository:

```bash
cd frugal-testing-ai-native-assignment
```

Each practical task contains its own `package.json` and dependency configuration.

Navigate into the required question directory and install dependencies:

```bash
npm install
```

Install Playwright Chromium where required:

```bash
npx playwright install chromium
```

On the user's Windows PowerShell environment, the equivalent commands may be:

```bash
npm.cmd install
npx.cmd playwright install chromium
```

---

# Q1. Dynamic HTML5 Canvas State and Asynchronous Race Handling

**Directory:** `Section-A/Q1-Canvas/`

## Objective

Develop a browser automation framework capable of validating dynamic Canvas states under asynchronous WebSocket communication, controlled network latency, corrupted state and rapid user interactions.

## Key Components

The implementation covers:

- WebSocket communication
- Fibonacci-based latency
- Canvas pixel detection
- Dynamic target coordinate calculation
- Hover, drag and click interactions
- Circuit-breaker logic
- Corrupted state handling
- Race-condition measurement
- Structured error handling

## Run Tests

From the Q1 directory:

```bash
npm.cmd test
```

For headed execution:

```bash
npm.cmd run test:headed
```

The Playwright tests validate the complete browser workflow and the expected recovery and failure-handling behavior.

---

# Q2. Cryptographic Replay Protection

**Directory:** `Section-A/Q2-Crypto-Replay/`

## Objective

Implement and test a controlled transaction API that authenticates requests and prevents replay attacks.

## Key Components

The implementation demonstrates:

- HMAC-SHA512 request authentication
- Challenge-token handling
- Transaction identifiers
- Timestamp validation
- Salt handling
- Raw request-body verification
- Replay detection
- Tampered-request rejection
- HTTP security responses
- Transaction state protection

## Run Tests

From the Q2 directory:

```bash
npm.cmd test
```

The test suite verifies that a valid authenticated request succeeds while an exact replay is rejected and a tampered request fails authentication.

---

# Q3. Closed Shadow DOM and Resilient Automation

**Directory:** `Section-A/Q3-Shadow-DOM/`

## Objective

Develop a resilient automation strategy for locating targets across nested Shadow DOM boundaries while avoiding brittle selectors such as generated CSS classes, IDs, XPath and text matching.

## Key Components

The implementation demonstrates:

- Nested Shadow DOM traversal
- Open and closed Shadow DOM handling
- Early `attachShadow` instrumentation
- Dynamic class regeneration
- Selector-independent discovery
- Role-based target identification
- Geometry-based target identification
- Reload-resistant discovery
- Accessibility-oriented reasoning

## Run Tests

From the Q3 directory:

```bash
npm.cmd test
```

The tests validate both the controlled Shadow DOM traversal workflow and the limitations of late instrumentation against already-created closed Shadow Roots.

---

# Section B – Technical and Behavioral Analysis

**Directory:** `Section-B/`

Section B contains written responses for **Q4–Q20** and the behavioral evaluation.

### Topics Covered

- AI-assisted software engineering
- Debugging and root-cause analysis
- Software testing
- Test synchronization
- Security considerations
- Autonomous engineering agents
- System reliability
- AI-generated code validation
- Architectural decision-making
- Responsible use of generative AI
- Technical problem solving
- Behavioral and professional scenarios

The behavioral responses are maintained separately in:

```text
Section-B/Behavioral-Answers.md
```

---

# Q21. Professional Technical Article

**Directory:** `Q21/`

## Selected Topic

**Defeating the Flakiness Monster: A Deep Dive into State Polling, Explicit Synchronizations, and Memory Leak Identifications inside Micro-Frontend Automation**

## Article Coverage

The article analyzes the causes of flaky automation in distributed micro-frontend environments and discusses engineering approaches for improving test reliability.

Key areas include:

- Micro-frontend test flakiness
- State polling
- Explicit synchronization
- Distributed UI events
- Race conditions
- Memory-leak identification
- Memory monitoring
- CI/CD integration
- Real-world architectural trade-offs

---

# Architectural Design Decisions

The practical projects separate application behavior, automation logic, network handling, state detection and failure handling.

### Canvas State Validation

Pixel-based validation is used for the Canvas task because the visual cells are not represented as independent DOM elements. The automation therefore evaluates actual rendered pixel data instead of depending solely on DOM selectors.

### Network Fault Injection

The Q1 test environment introduces controlled WebSocket latency and fault conditions to evaluate automation behavior under asynchronous network conditions.

### Cryptographic Request Validation

Q2 uses HMAC-SHA512 to authenticate requests and verifies that previously accepted requests cannot simply be replayed.

### Shadow DOM Automation

Q3 explores semantic and geometry-based target identification to reduce dependency on generated CSS classes and conventional selectors.

---

# AI-Assisted Development

Generative AI was used as an engineering assistant during the development process.

AI assistance was used for:

- Understanding technical requirements
- Architectural planning
- Implementation guidance
- Debugging
- Test design
- Technical explanations
- Documentation improvement
- Identifying edge cases

Generated suggestions were not treated as automatically correct. Implementations were reviewed, executed locally, tested and refined based on actual application behavior and test output.

The development process emphasized understanding and validating generated solutions rather than blindly depending on AI-generated code.

---

# Testing Results

| Test Area | Result |
|---|---|
| Q1 WebSocket latency handling | Passed |
| Q1 Canvas pixel detection | Passed |
| Q1 Dynamic interaction | Passed |
| Q1 Circuit-breaker behavior | Passed |
| Q1 Corrupted-state validation | Passed |
| Q2 HMAC authentication | Passed |
| Q2 Replay detection | Passed |
| Q2 Tampered request rejection | Passed |
| Q3 Shadow DOM traversal | Passed |
| Q3 Dynamic class resilience | Passed |
| Q3 Accessibility-oriented targeting | Passed |
| Q3 Late closed-root access limitation | Verified |

---

# Known Limitations

- The projects use controlled local test environments rather than production infrastructure.
- Network timing can vary because of browser and operating-system scheduling.
- Q2 uses a local test environment for cryptographic and replay-protection validation.
- Q3's closed Shadow DOM access depends on instrumentation being installed before the relevant Shadow Root is created.
- Accessibility-oriented testing is performed within the controlled browser test environment.
- The demonstrated architectures are engineering prototypes and are not presented as production deployments.

---

# Security and Repository Hygiene

The repository is intended to contain source code, tests and technical documentation only.

The following should not be committed:

- API keys
- Passwords
- Private credentials
- `.env` files containing secrets
- Personal documents
- Unnecessary generated test artifacts
- Large temporary files
- Private submission evidence

A `.gitignore` file is included to help prevent accidental commits of unnecessary files.

---

# Conclusion

This assignment demonstrates practical exploration of **AI-native software quality engineering**, asynchronous browser automation, network fault injection, cryptographic validation, Shadow DOM automation and resilient system design.

The implementation emphasizes observable system behavior, structured failure handling, reproducible testing, responsible AI-assisted development and transparent documentation of technical limitations.

---

## Author

**Viswa Sravanth Volisetti**

B.Tech – Computer Science and Engineering  
GITAM University, Visakhapatnam  
2023–2027
