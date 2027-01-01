# TrialMatch

Describe a health situation in plain words and get matching, currently recruiting clinical trials, with the eligibility rules explained in plain language.

Link: https://github.com/AdityaTakuli/Clinical-Trial-Matching
Site: https://clinical-trial-matching-pied.vercel.app

## Built

### September 2026 · Chat and profiles
- Chat — Saved conversations about trials.
- Patient profile — Saved and reused for searches.
- Trial registrations — Register interest in a trial and keep the list.
- Model fallbacks — Moves to the next language model when one isn't available.

### August 2026 · First version
- Plain-language search — A LangGraph pipeline reads the request, finds the condition, fetches trials and ranks them.
- Condition matching — By meaning, against a list of 500 conditions.
- Live trials from ClinicalTrials.gov — Nothing invented; every card links to its source.
- Accounts — Sign-up, search history and saved trials.
- Search cache and rate limits — With Redis.
- Responsive Next.js site — Trial cards, charts, and a 3D globe on the home page.
- Docker setup

## Left

## Testing needed

## Suggestions
- Run the search-quality evaluation on every change, and show its recall here (Claude)
- Let people filter results by distance and trial phase (Claude)

## Notes
