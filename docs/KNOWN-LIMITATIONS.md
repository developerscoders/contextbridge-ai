# Known limitations and security notes

- DOM capture is best-effort; provider UI changes may break selectors.
- This starter captures text present in the open page, not hidden account history or inaccessible files.
- There is no universal API for inserting a full transcript into all three AI products. Transfer is user-mediated: copy a context prompt, open the target, then paste.
- Share links are bearer links. Before production, add authentication, revocation, rate limits, encryption at rest, retention controls, abuse reporting and privacy controls.
- Do not claim end-to-end encryption until implemented and independently reviewed.
- The extension must remain user-triggered and must not collect credentials, cookies, or session tokens.
