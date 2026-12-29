# UX/UI Auditor

A scoring rubric for evaluating wireframes and user flows, grounded in Nielsen Norman Group usability heuristics, conversational AI / chatbot UX guidance, and dashboard/data-visualization best practices.

Score each criterion: 0 = Missing, 1 = Partial, 2 = Complete

| Criterion | Score |
|---|---|
| Visibility of system status (loading, "fetching data" states) | |
| Match between system and real world (plain language, familiar terms) | |
| User control & freedom (undo, back, exit, restart a query) | |
| Consistency of patterns across screens | |
| Error prevention (guardrails before a bad query is submitted) | |
| Recognition over recall (visible options vs. requiring memory) | |
| Flexibility & efficiency (shortcuts, sample questions, quick re-entry) | |
| Aesthetic & minimalist design (no unnecessary clutter) | |
| Help users recognize, diagnose, and recover from errors | |
| Navigation & information architecture clarity | |
| Capability transparency (what the assistant can/can't answer, stated upfront) | |
| Graceful fallback / escape hatch (restart, rephrase, human handoff) | |
| Conversation context & continuity (follow-ups, resuming threads) | |
| Data visualization clarity (right chart/table type, clearly labeled) | |
| Source attribution & data freshness visibility | |
| Accessibility (contrast, screen-reader-friendly tables, non-color-only cues) | |
| Responsiveness & performance feedback (perceived speed within stated SLA) | |
| Onboarding / first-use guidance | |

Max score: 36

## AI / Conversational Checklist

- [ ] Capability boundaries communicated before the user types
- [ ] Confidence/uncertainty signaled when relevant
- [ ] Decline states offer a rephrase suggestion, not a dead end
- [ ] Context persists across follow-up turns
- [ ] Escalation/handoff path to a human analyst exists
- [ ] Response format is consistent (summary + table/chart + source)
- [ ] Empty, loading, and error states are designed — not just the happy path

## Rating

- 29–36: Excellent
- 24–28: Strong
- 18–23: Fair
- <18: Needs improvement

## Sources

- [Jakob Nielsen's 10 Usability Heuristics](https://www.nngroup.com/articles/)
- [UX Design Best Practices for Conversational AI and Chatbots](https://www.neuronux.com/post/ux-design-for-conversational-ai-and-chatbots)
- [Nine UX best practices for AI chatbots](https://www.mindtheproduct.com/deep-dive-ux-best-practices-for-ai-chatbots/)
- [Dashboard Design UX Pattern Analysis](https://www.pencilandpaper.io/articles/ux-pattern-analysis-data-dashboards)
- [Enterprise Data Visualization: UI Design Dos, Don'ts, and Best Practices](https://www.koruux.com/blog/enterprise-data-visualization/)
