# Local business types and industry patterns

Choose the narrowest accurate type. Check vocabulary and search eligibility separately.

- Food — Restaurant, CafeOrCoffeeShop, BarOrPub, Bakery, FastFoodRestaurant, IceCreamShop or
  FoodEstablishment. Add cuisine, menu, hours and reservations if supported.
- Healthcare — MedicalClinic, Hospital, Dentist, Physician, Optician, Pharmacy or MedicalBusiness.
  Distinguish providers from facilities and verify professional details.
- Law — LegalService for a practice, Person for a professional. Avoid the legacy Attorney type.
- Home services — Plumber, Electrician, HVACBusiness, RoofingContractor, GeneralContractor,
  HousePainter, Locksmith, MovingCompany or HomeAndConstructionBusiness. Specify real service areas.
- Property — RealEstateAgent for an agent or agency. Avoid invented types.
- Automotive — distinguish AutoDealer, AutoRepair and AutoPartsStore departments.

Verify name and public postal address where applicable. Add stable ID, official URL, image,
international phone, coordinates, openingHoursSpecification, priceRange and sameAs where truthful.
Check address locality, region, postcode and country. Never expose a hidden home address. Do not
manufacture reviews or mark up self-serving ratings for a search feature.

Match the visible site, Business Profile, major maps, local directories and relevant industry
sources such as booking platforms, licensing registries, professional associations or dealer
directories. Use one Organization ID for the parent and a distinct branch ID on each location page.

```json
{"@context":"https://schema.org","@graph":[{"@type":"Organization","@id":"https://example.org/#org","name":"Example Group"},{"@type":"Restaurant","@id":"https://example.org/central/#location","name":"Example Central","branchOf":{"@id":"https://example.org/#org"}}]}
```

This example shows entity relationships only. Supply verified details before validation.
