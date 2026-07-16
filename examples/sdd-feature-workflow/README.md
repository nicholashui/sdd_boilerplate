# SDD Feature Workflow

```bash
npm run spec:new -- --name cart-discount --type feature --risk medium --owner human:ada --code-path "src/cart/**" --test-path "tests/cart/**"
npm run spec:validate
npm run spec:transition -- --change cart-discount --to clarifying --actor human:ada --reason "Clarify acceptance behavior"
npm run spec:transition -- --change cart-discount --to review_ready --actor human:ada --reason "Requirements and design are reviewable"
```

Record real human approvals, transition to implementation, complete tasks, record trusted evidence, and pass the applicable gate. Do not paste these example identities into a real ledger.