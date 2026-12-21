# DataForSEO Maps and business data

Use a configured authorized connector. Keep credentials and full request logs private. Check current
availability, limits and prices at https://dataforseo.com/pricing/serp-api
and https://dataforseo.com/pricing/business-data before any paid operation. Historical POST paths
under https://api.dataforseo.com/v3/ follow.

| Path                                            | Inputs and use                                                                                     |
|-------------------------------------------------|----------------------------------------------------------------------------------------------------|
| serp/google/maps/live/advanced                  | Keyword, coordinate and zoom, language and depth. Read rank, place ID, title, category and rating. |
| business_data/google/my_business_info/live      | Business and location or stable ID. Review categories, contacts, attributes, photos and hours.     |
| business_data/google/reviews/task_post          | Place ID, CID or query, language, depth and sort order. Track task completion and sample window.   |
| business_data/google/questions_and_answers/live | Historical Q&A endpoint. Verify support before use.                                                |
| business_data/business_listings/search/live     | Filter indexed listings by location and category for competitor discovery.                         |

Distinguish live SERPs from preindexed discovery. Confirm identity before merging across platforms.
Prefer stable identifiers for reviews where supported. Analyze trends and owner replies without
exposing reviewer identities. Compare like periods and sample sizes.

Calculate live grid tasks as points × keywords. Source examples use $0.002 per point, $0.098 for 49
and $0.294 for 147. These are historical illustrations. Account for result depth, search operators,
additional review batches, priority and retries. Use current quotes and a hard budget. Do not
resubmit chargeable tasks blindly.
