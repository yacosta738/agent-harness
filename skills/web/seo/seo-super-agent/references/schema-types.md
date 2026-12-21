# Structured data selection and validation

Prefer JSON-LD. Select the most specific truthful type and connect entities with stable identifiers.
Schema.org vocabulary and a search provider's display features have different requirements. Verify
current eligibility before recommending implementation.

| Type                   | Candidate properties                                                |
|------------------------|---------------------------------------------------------------------|
| Organization           | name, url, logo, contactPoint, sameAs                               |
| LocalBusiness          | name, address, telephone, openingHours, geo, priceRange             |
| SoftwareApplication    | name, operatingSystem, applicationCategory, offers, aggregateRating |
| WebApplication         | name, applicationCategory, offers, browserRequirements, featureList |
| Product                | name, image, description, sku, brand, offers, review                |
| Offer                  | price, priceCurrency, availability, url, validFrom                  |
| Service                | name, provider, areaServed, description, offers                     |
| Article                | headline, author, datePublished, dateModified, image, publisher     |
| BlogPosting            | Use Article properties with the appropriate subtype                 |
| NewsArticle            | Use Article properties with the appropriate subtype                 |
| Review                 | reviewRating, author, itemReviewed, reviewBody                      |
| AggregateRating        | ratingValue, reviewCount, bestRating, worstRating                   |
| BreadcrumbList         | itemListElement, position, name, item                               |
| WebSite                | name, url, potentialAction                                          |
| WebPage                | name, description, datePublished, dateModified                      |
| Person                 | name, jobTitle, url, sameAs, image, worksFor                        |
| ContactPage            | name, url                                                           |
| VideoObject            | name, description, thumbnailUrl, uploadDate, duration, contentUrl   |
| ImageObject            | contentUrl, caption, creator, copyrightHolder                       |
| Event                  | name, startDate, endDate, location, organizer, offers               |
| JobPosting             | title, description, datePosted, hiringOrganization, jobLocation     |
| Course                 | name, description, provider, hasCourseInstance                      |
| DiscussionForumPosting | headline, author, datePublished, text, url                          |
| ProductGroup           | name, productGroupID, variesBy, hasVariant                          |
| ProfilePage            | mainEntity                                                          |
| QAPage                 | mainEntity                                                          |

The course marks HowTo, SpecialAnnouncement, CourseInfo, EstimatedSalary, LearningVideo,
ClaimReview, VehicleListing, Practice Problem and Dataset for renewed eligibility checks. It notes a
reversal for Book Actions. Treat FAQPage as informational and reserve QAPage for a genuine user
question with community answers. Do not remove valid markup solely because a search feature changed.

Review product certification, ProductGroup variants, ProfilePage, DiscussionForumPosting, Speakable,
member benefits, shipping and returns, ConferenceEvent and PerformingArtsEvent when relevant. Check
price, currency, availability, variant identifiers and country-specific return policies against
visible content.

Validate JSON syntax, context, type, IDs, nesting, absolute URLs, required properties, ISO dates and
visible page consistency. Check rendered HTML for duplicates. Use Schema Markup Validator for
vocabulary and Rich Results Test for supported features. Submit only public URLs or approved
redacted snippets.
