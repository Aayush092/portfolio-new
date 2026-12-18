# Content guide

Every field in the admin, what it's for, where it shows on the site, and its limit. Work through it in this order: account, profile, projects, services, experience, layout, contact form, SEO, then publish.

**How saving works**

- **Profile, Services, Experience, Layout, Theme, SEO, Contact form and Features** save as *unpublished changes*. Use **Preview** to check them, then **Publish** (top right) to make them live.
- **Projects** save directly. A project set to *Published* is live as soon as you save it; a *Draft* only appears in Preview.
- **Media** details (alt text, focal point) update straight away.
- Text fields marked *formatting* accept `**bold**`, `_italic_`, `` `code` `` and `[link text](https://…)`. Leave a blank line between paragraphs.

---

## 1. Your account — Settings

| Field | Limit | What to do |
| --- | --- | --- |
| Name, Email | — | Your real name and the email you'll sign in with |
| Password | 12+ characters | Replace the seeded password straight away |
| Two-step sign-in | — | Turn it on (Settings → Security) and scan the QR code with an authenticator app |
| Team | Owner only | Add editors only if someone else will update content |

---

## 2. Profile — Content → Profile

| Field | Limit | Shown on the site | What to put |
| --- | --- | --- | --- |
| **Name** | 80, required | Navigation, giant hero name, footer, page titles, share images, favicon initials | Your name as you want it displayed. Shorter names look bigger in the Poster and Index heroes |
| **Role** | 120 | Dashboard, share image | e.g. *Senior full-stack engineer* |
| **Headline** | 260 | Hero (the big line in the Console hero, the lede in the others), share image | One sentence about who you build for and what. Aim for under 100 characters |
| **Short intro** | 700 | Hero intro paragraph (Statement and Console heroes) | 1–2 sentences: experience, main stack, how you work |
| **Location** | 140 | Hero, share image | e.g. *Pune, working remotely* |
| **Public email** | valid email or empty | Giant email in Contact, search menu "Copy email" and "Write an email" | The address you want enquiries at (ideally on your own domain) |
| **Bio** | 6,000, formatting | About section. The first paragraph is set large | 3 short paragraphs: how you started, what you do now, what you care about. Write in first person |
| **Availability: status** | Open / Limited / Closed | Dot next to the message (Open pulses) | Your real status |
| **Availability: message** | 160 | Hero, Services, search menu | e.g. *Available from March 2027* or *Booked until June* |
| **Availability: detail** | 260 | Under the message | e.g. *Small fixes can start sooner* |
| **Portrait** | image | About section (4:5 crop) | A photo at least 1200 × 1500 px. Set the focal point on your face in Media. Without one, your initials show |
| **CV** | PDF | About section button, search menu "Download CV" | Your current CV as a PDF |
| **Links** | up to 12; label 40, full URL | About section buttons, footer, search menu | GitHub, LinkedIn, X, Dribbble, blog… Use full `https://` addresses. Drag to set the order |

---

## 3. Projects — Content → Projects

Create one with **New project**. Drag rows to set the order on the site; the **star** puts a project in the home page's Selected work.

### Project details

| Field | Limit | Shown on the site | What to put |
| --- | --- | --- | --- |
| **Title** | 120, required | Everywhere the project appears; giant on the case study and the "Next project" link | Product or project name. One or two words looks best |
| **Summary** | 300 | Home page work section, Work page, search menu, default search description | One line: what it is and who it's for |
| **Introduction** | 1,200 | Opening paragraph of the case study (falls back to Summary) | 1–3 sentences on the outcome: what it replaced or made possible |
| **URL slug** | 80; lowercase, numbers, single hyphens; unique | The address: `/work/your-slug` | Short and readable. Use the ↻ button to make it from the title. Changing it later breaks old links |
| **Status** | Draft / Published | Only Published projects are public | Keep it Draft until the case study is ready |
| **Feature on home page** | on/off | Selected work on the home page (Layout decides how many) | Your 3–5 strongest projects |
| **Project colour** | hex colour | Stacked panel background, Poster case-study header, page-transition wipe, share image | A brand colour from the product. Text on it switches between black and white automatically |
| **Cover image** | image | Lists, panels, windows, top of the case study | A product screenshot, 16:10, at least 2400 × 1500 px |
| **Client** | 120 | Meta line, panels, share image | Company name, or *Open source* / *Personal project* |
| **Year** | 1990–2100 | Lists and panels; used as Timeline if that's empty | Year it shipped |
| **Your role** | 120 | Case study details | e.g. *Lead engineer, on contract* |
| **Team** | 160 | Case study details | e.g. *2 engineers, 1 designer* |
| **Timeline** | 120 | Case study details | e.g. *7 months, 2025* |
| **Stack** | up to 20, each 40 | Tags, panel stack line, the Work page's *Built with* picker, links from Skills | Main technologies only (5–6 reads best) |
| **Tags** | up to 20, each 40 | Work page filter buttons | One or two broad groups shared between projects, e.g. *AI*, *Web platforms*, *Real-time*. The first eight groups show, in the order of your projects |
| **Live site / Source code** | `https://` links | Buttons under the case-study intro | Only public links |
| **Page title** (SEO) | 120 (aim for 60) | Browser tab, search results | Leave empty to use the title |
| **Description** (SEO) | 320 (aim for 160) | Search results, link previews | Leave empty to use the summary |

### Case study blocks

Up to 200 blocks per project. A **Heading** starts each part of the story; the Docs layout turns headings into a contents list. A structure that reads well:

1. **The problem** — what was broken or missing, and for whom
2. **What I built** — the solution, with screenshots
3. **One decision worth explaining** — a technical choice, with a code sample or diagram
4. **Result** — what changed, then a client quote

| Block | Fields and limits | Tips |
| --- | --- | --- |
| **Text** | 8,000, formatting | Short paragraphs of 2–4 sentences |
| **Heading** | 200 | Plain words, not clever ones |
| **Image** | image, caption 400, width: Text width / Wide / Edge to edge | Wide for screenshots; Edge to edge for one hero moment per study |
| **Gallery** | 1–9 images, each with a caption | *Tall and wide*: portrait image (4:5) beside a landscape one. *Two* / *Three equal*: crops to 4:3 |
| **Quote** | quote 1,200; name 100; role 160 | Real quotes only, with permission |
| **Code** | file name 120; language; highlight lines (e.g. `3-5,8`); code 20,000 | Keep it under ~15 lines and highlight the lines that matter |
| **Diagram** | 1–6 boxes (title 60, note 140, highlight); optional branch below one box (label 80, title 60, note 140); caption 400 | Highlight the box the section is about |
| **Key facts** | up to 6; value 40, label 120 | Real, checkable numbers only |
| **Callout** | 2,000, formatting; Quiet or Accent | One key insight per study |
| **Embed** | URL 500; 16:9 / 4:3 / square; caption 400 | Works with YouTube, Vimeo, Figma, CodeSandbox, StackBlitz, or a direct `.mp4`/`.webm` link |
| **Divider** | — | Separates major parts |

---

## 4. Services — Content → Services

Up to 12 services. Drag to reorder. The section heading, intro and button are set in Layout.

| Field | Limit | Shown on the site | What to put |
| --- | --- | --- | --- |
| **Title** | 90, required | Services section (very large in the Big rows layout) | 2–4 words, e.g. *Product engineering* |
| **Description** | 700 | Under or beside the title | One sentence on what the client gets |
| **Terms** | 140 | Under the description | How it's usually scoped, e.g. *Fixed scope, 4–10 weeks* |
| **Status** | Open / Waitlist / Closed | Badge | Whether you're taking this kind of work |
| **Status note** | 140 | Replaces the badge text | e.g. *Waitlist until April* |

---

## 5. Experience — Content → Experience

Up to 30 roles, newest first.

| Field | Limit | What to put |
| --- | --- | --- |
| **Period** | 40 | e.g. *2023 – now*, *2019 – 2023* |
| **Role** | 100, required | Job title |
| **Company** | 100 | Employer, or leave empty for freelance |
| **Summary** | 500 | One line on scope or a highlight |
| **Current role** | on/off | Highlights the node in the Timeline layout |

---

## 6. Media — Content → Media

Uploads: JPG, PNG, WebP, AVIF, GIF, SVG, MP4, WebM or PDF, up to 25 MB each. Drag files anywhere on the page.

| Field | Limit | What to do |
| --- | --- | --- |
| **Alt text** | 300 | Describe what the image shows, e.g. *Dispatch board with runs on a timeline beside a live map*. The SEO checklist flags images without it |
| **Default caption** | 400 | Optional |
| **File name** | 160 | Rename uploads like `IMG_4021.png` to something meaningful |
| **Focal point** | click the image | The part that must stay visible when it's cropped (faces, the key UI) |

**Recommended sizes:** covers 16:10 at 2400 × 1500; portrait 4:5 at 1200 × 1500; gallery 4:3; share image 1200 × 630. Use WebP or JPG for photos and PNG for UI screenshots. JPG, PNG, WebP and AVIF are resized automatically; SVG and GIF are served as-is. Use MP4 for short looping clips; they play muted.

---

## 7. Layout — Design → Layout

### Home page sections

Every section has a **show/hide switch**, a **Layout** picker and a **Link anchor** (lowercase letters, numbers and hyphens, 40 characters; navigation links like `#work` jump to it). Most also have **Heading** (160) and **Intro** (1,000).

| Section | Options to set |
| --- | --- |
| **Hero** | Background (none, accent, inverted, custom colour); show intro, availability and location; main button label and link (e.g. *See the work* → `#work`); second button label and link (leave the label empty to hide it). Name, headline and intro come from Profile |
| **Selected work** | Number of projects (1–24), only featured, link to all work and its label |
| **Services** | Background; show status, terms and next opening; button label and link |
| **About** | Show portrait, links, CV download |
| **Experience** | Show summaries |
| **Numbers** (add any number) | Figures, one per line as `80%+ \| cut in AI model cost` (four fit in a row, eight at most); count up from zero; background. Real, checkable numbers only |
| **Skills** | Skills, one group per line as `Databases: PostgreSQL, MySQL`; link skills to projects; background. A skill links to the Work page when a published project has it in its **Stack** |
| **Contact** | Background; show the form; show the email |
| **Text** (add any number) | Heading; body (formatting); background |
| **Call to action** (add any number) | Heading; background; button label and link |

The seeded headings and intros are placeholder copy. Rewrite them in your own voice (for example the Contact heading *Have something that needs building?*).

### Other tabs

| Tab | Fields |
| --- | --- |
| **Navigation** | Up to 8 links (label 30, target: `#anchor`, `/work` or a full URL); search menu; light/dark button; sticky navigation; optional highlighted button (label 30, link) |
| **Case studies** | Layout (Editorial, Docs, Poster); show project details, contents list, next-project link |
| **Work page** | Title (80); intro (500); layout (Colour grid or Index list); filters |
| **Footer** | Note (240), e.g. *Built with Next.js*; social links; back-to-top link |

---

## 8. Contact form — Audience → Inbox → Form settings

| Field | Limit | What to put |
| --- | --- | --- |
| **Form title** | 140 | e.g. *Send a message* |
| **Ask when they need it** + options | up to 8, each 40 | e.g. *This month*, *In 1–3 months*, *Later this year*, *Not sure yet* |
| **Ask for a rough budget** + options | up to 8, each 40 | Only if you want it; use your own currency and ranges |
| **Message after sending** | 260 | e.g. *Thanks. I'll reply within two working days.* |
| **Privacy note** | 260 | One line on what happens to the message |
| **Booking link label / link** | 40 / URL | e.g. *Book a 20-minute call* → your Cal.com or Calendly link. Both are needed for it to show |

Email notifications for new messages need `RESEND_API_KEY`, `NOTIFY_EMAIL_FROM` and `NOTIFY_EMAIL_TO` set on the server.

---

## 9. SEO and sharing — Audience → SEO

| Field | Limit | What to put |
| --- | --- | --- |
| **Site name** | 80 | Usually your name |
| **Title pattern** | 80, must include `%s` | e.g. `%s | Your Name` |
| **Home page title** | 120 (aim for 60) | e.g. *Your Name, full-stack engineer* |
| **Description** | 320 (aim for 50–160) | Who you are, what you build, where you work |
| **Keywords** | 400, comma separated | Optional |
| **Work page title / description** | 120 / 320 | For the `/work` page |
| **Share image** | Made from your theme, or your own image (1200 × 630) | The generated one uses your name, headline and theme colours |
| **X / Twitter handle** | 40 | Without the @ |
| **Allow search engines** | on/off | Off while you're filling the site in; turn it on at launch |

The **Checklist** panel on this page shows what's still missing.

---

## 10. Theme — Design → Theme

Not content, but your brand: pick a preset, then adjust the colours, fonts, shape and motion. Contrast badges warn when text would be hard to read. **Save current** keeps a variation you can switch back to later.

---

## 11. Features — Settings → Features

Search menu, contact form, analytics and Do Not Track. Leave them all on unless you have a reason to change them.

---

## 12. Remove the placeholder content

- [ ] **Projects:** delete or rewrite Harbour, Fieldnote, Quill, Tallyroom and Paperboat
- [ ] **Media:** delete the seed screenshots once your own covers are in (Media shows where each file is used)
- [ ] **Profile:** name, headline, intro, location, email, bio, availability, links
- [ ] **Services and Experience:** replace every entry
- [ ] **SEO:** site name, title pattern, home title and description all mention *Ellis Marr*
- [ ] **Layout:** rewrite the section headings and intros; check the footer note
- [ ] **Inbox:** delete the two sample messages
- [ ] **Analytics:** Settings → Data → Clear analytics (the seeded numbers are fake)

## 13. Before you publish

- [ ] Open **Preview** and click through home, `/work` and every case study, on a phone too
- [ ] Every image has alt text; every published project has a cover and a summary
- [ ] Send yourself a test message through the contact form
- [ ] Turn on **Allow search engines** and set `SITE_URL` to your real domain on the server
- [ ] Press **Publish**
