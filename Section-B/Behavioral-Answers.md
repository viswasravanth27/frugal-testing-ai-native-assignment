&#x20;**Behavioral \& Fit Evaluation**



&#x20;Situation A — Handling an Ambiguous Technical Problem



Selected Option: A(i)\*\*



*When I encounter an ambiguous technical problem, I first clarify the expected behavior and identify the available evidence rather than immediately making assumptions. I break the problem into smaller components, reproduce the issue if possible, and inspect logs, inputs, system behavior, and dependencies. I then form a hypothesis and test it systematically. If documentation is incomplete, I use source code, controlled experiments, and reliable technical references to understand the undocumented behavior. I also document my findings so that the solution can be reproduced and reviewed by others.*



\---



&#x20; Situation B — Working with Generative AI



Selected Option: B(i)\*\*



*I use generative AI as an engineering assistant rather than as a replacement for technical reasoning. I can use it to understand unfamiliar concepts, generate initial implementation ideas, review code, identify possible edge cases, and improve documentation. However, I verify generated code through testing, debugging, documentation, and independent reasoning before integrating it into a project. I avoid blindly accepting generated dependencies or solutions, especially when they involve authentication, security, external APIs, or production-critical logic. This approach allows me to benefit from AI while maintaining ownership and understanding of the final implementation.*



\---



&#x20;Situation C — Debugging Under Pressure



Selected Option: C(i)\*\*



*When a system fails under time pressure, I prioritize understanding the failure before attempting multiple random fixes. I first reproduce the problem and determine whether it is related to the application logic, environment, network, timing, dependency, or test itself. I then use logs, error messages, test output, and controlled experiments to isolate the root cause. For example, while working with asynchronous Playwright tests, I would investigate race conditions and state synchronization rather than simply increasing fixed delays. Once the issue is identified, I implement the smallest reliable fix, rerun the relevant tests, and verify that the change has not introduced a regression.*



\---



&#x20;Situation D — Learning and Adapting to New Technologies



Selected Option: D(i)\*\*



*When I need to work with an unfamiliar technology, I start by understanding its purpose, core concepts, and expected usage. I then build a small controlled example before integrating it into a larger project. During the learning process, I refer to official documentation, experiment with the technology, and use debugging and testing to validate my understanding. I am comfortable using AI tools to accelerate learning, but I verify important technical information independently. My goal is not only to make the technology work, but also to understand its limitations, security considerations, and appropriate use cases so that I can make better engineering decisions.*

