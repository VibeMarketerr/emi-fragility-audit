# Launch kit

Copy and settings for putting the project in front of people. Swap `[link]` for the live URL, https://vibemarketerr.github.io/emi-fragility-audit/, before posting.

## GitHub repository settings

**Description** (the About box):

> Stress-test an EMI against a pay cut, a job gap and a salary reset instead of today's salary. Zero dependencies, runs in the browser.

**Website:** your GitHub Pages URL.

**Topics:** `emi`, `personal-finance`, `financial-planning`, `stress-test`, `home-loan`, `india`, `vanilla-js`, `github-pages`, `no-dependencies`

**Social preview:** Settings, General, Social preview, upload `assets/og-image.png` (1200 by 630). This is the image that shows when the repository link is pasted into Slack, LinkedIn or X.

**Pin it** to your GitHub profile, and set the screenshot (`docs/screenshot.png`) as the first thing in the README, which it already is.

## Before you share it

- [ ] Settings, Pages, source set to GitHub Actions
- [ ] First deploy is green and the live URL loads
- [ ] Paste the live URL into a LinkedIn or X post preview and confirm the card image appears
- [ ] Open a share link (`#emi=...`) in a private window and confirm it restores the numbers

## X post

Built a small tool that stress-tests an EMI against a bad year instead of today's salary. You put in your EMI, income, essentials and savings, and it runs a pay cut, a job gap and a salary reset, then draws how many months your savings last under each. The idea behind it is that a lot of EMIs look fine on current numbers and still go red once you assume six months without a job and a lower salary after, so I wanted something that shows that gap instead of handing you a single ratio. It runs entirely in the browser, nothing gets sent anywhere, and the code and the scoring rules are on GitHub if you want to poke at them or change the thresholds. [link]

## LinkedIn post

I turned a framework about EMIs and career fragility into a working tool. The framework argues that most EMI checks are a snapshot of today's salary, and that a real stress test asks what happens when your career has a fragile phase of a year or two.

The tool takes your EMI, income, essentials and savings, runs four shocks (a pay cut, a job gap, a salary reset and the search time you would want without panic-timing an offer), and plots your savings month by month so you can see the month they run out. It also shows what the plain snapshot would have said, because the distance between the two is the whole point.

It is open source, has no dependencies and no backend, and your numbers never leave the browser. The scoring rules are in one file with tests, so if you disagree with a threshold you can change it. [link]

## If someone asks how it was built

Plain JavaScript modules, no framework or bundler. The scoring engine is pure functions with a node:test suite, including property tests (a bigger EMI never improves the verdict). Copy lives in its own file so the voice can change without touching the logic. Share links use the URL fragment so numbers never reach a server. CI runs the tests on two Node versions and deploys to GitHub Pages.
