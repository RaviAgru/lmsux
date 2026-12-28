/* =============================================================================
   Media Library — PLACEHOLDER contents
   -----------------------------------------------------------------------------
   🚩 The Media Library is NOT SPECIFIED. The settings sheet puts "reuse from
   Media Library" in MVP for thumbnails, but there is no media entity in
   LMS Data/schema.sql, no page ID in the sitemap, and no seeded assets — so
   ownership, scoping (tenant? OU?), formats and permissions are all open.
   Raised in master reference §12.12.

   These tiles exist so the picker (DOM-85) can be built and reviewed. They are
   inline SVG data URIs on purpose: no network, and it works from file://.
   Replace this file with the real asset service — the picker reads only
   `id`, `name`, `url`, so the shape is the contract.
   ============================================================================= */

window.LMS_MEDIA_LIBRARY = [
  {
    "id": "media_001",
    "name": "Compliance banner",
    "kind": "image",
    "width": 320,
    "height": 180,
    "url": "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22320%22%20height%3D%22180%22%20viewBox%3D%220%200%20320%20180%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%22%20stop-color%3D%22%231f4f8f%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%234a8fd4%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url%28%23g%29%22%2F%3E%3Ccircle%20cx%3D%22268%22%20cy%3D%2240%22%20r%3D%2246%22%20fill%3D%22%23ffffff%22%20opacity%3D%220.10%22%2F%3E%3Ccircle%20cx%3D%2252%22%20cy%3D%22150%22%20r%3D%2234%22%20fill%3D%22%23ffffff%22%20opacity%3D%220.08%22%2F%3E%3Ctext%20x%3D%2224%22%20y%3D%22100%22%20font-family%3D%22Helvetica%2CArial%2Csans-serif%22%20font-size%3D%2222%22%20font-weight%3D%22600%22%20fill%3D%22%23ffffff%22%3ECompliance%202026%3C%2Ftext%3E%3C%2Fsvg%3E"
  },
  {
    "id": "media_002",
    "name": "Onboarding cover",
    "kind": "image",
    "width": 320,
    "height": 180,
    "url": "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22320%22%20height%3D%22180%22%20viewBox%3D%220%200%20320%20180%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%22%20stop-color%3D%22%230f6b4f%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%233fb98d%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url%28%23g%29%22%2F%3E%3Ccircle%20cx%3D%22268%22%20cy%3D%2240%22%20r%3D%2246%22%20fill%3D%22%23ffffff%22%20opacity%3D%220.10%22%2F%3E%3Ccircle%20cx%3D%2252%22%20cy%3D%22150%22%20r%3D%2234%22%20fill%3D%22%23ffffff%22%20opacity%3D%220.08%22%2F%3E%3Ctext%20x%3D%2224%22%20y%3D%22100%22%20font-family%3D%22Helvetica%2CArial%2Csans-serif%22%20font-size%3D%2222%22%20font-weight%3D%22600%22%20fill%3D%22%23ffffff%22%3EWelcome%20aboard%3C%2Ftext%3E%3C%2Fsvg%3E"
  },
  {
    "id": "media_003",
    "name": "Security awareness",
    "kind": "image",
    "width": 320,
    "height": 180,
    "url": "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22320%22%20height%3D%22180%22%20viewBox%3D%220%200%20320%20180%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%22%20stop-color%3D%22%237a2020%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23d45a5a%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url%28%23g%29%22%2F%3E%3Ccircle%20cx%3D%22268%22%20cy%3D%2240%22%20r%3D%2246%22%20fill%3D%22%23ffffff%22%20opacity%3D%220.10%22%2F%3E%3Ccircle%20cx%3D%2252%22%20cy%3D%22150%22%20r%3D%2234%22%20fill%3D%22%23ffffff%22%20opacity%3D%220.08%22%2F%3E%3Ctext%20x%3D%2224%22%20y%3D%22100%22%20font-family%3D%22Helvetica%2CArial%2Csans-serif%22%20font-size%3D%2222%22%20font-weight%3D%22600%22%20fill%3D%22%23ffffff%22%3EStay%20secure%3C%2Ftext%3E%3C%2Fsvg%3E"
  },
  {
    "id": "media_004",
    "name": "Sales enablement",
    "kind": "image",
    "width": 320,
    "height": 180,
    "url": "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22320%22%20height%3D%22180%22%20viewBox%3D%220%200%20320%20180%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%22%20stop-color%3D%22%236b4a0f%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23d4a53f%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url%28%23g%29%22%2F%3E%3Ccircle%20cx%3D%22268%22%20cy%3D%2240%22%20r%3D%2246%22%20fill%3D%22%23ffffff%22%20opacity%3D%220.10%22%2F%3E%3Ccircle%20cx%3D%2252%22%20cy%3D%22150%22%20r%3D%2234%22%20fill%3D%22%23ffffff%22%20opacity%3D%220.08%22%2F%3E%3Ctext%20x%3D%2224%22%20y%3D%22100%22%20font-family%3D%22Helvetica%2CArial%2Csans-serif%22%20font-size%3D%2222%22%20font-weight%3D%22600%22%20fill%3D%22%23ffffff%22%3EClose%20the%20deal%3C%2Ftext%3E%3C%2Fsvg%3E"
  },
  {
    "id": "media_005",
    "name": "Leadership series",
    "kind": "image",
    "width": 320,
    "height": 180,
    "url": "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22320%22%20height%3D%22180%22%20viewBox%3D%220%200%20320%20180%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%22%20stop-color%3D%22%234a2070%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%239a6fd4%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url%28%23g%29%22%2F%3E%3Ccircle%20cx%3D%22268%22%20cy%3D%2240%22%20r%3D%2246%22%20fill%3D%22%23ffffff%22%20opacity%3D%220.10%22%2F%3E%3Ccircle%20cx%3D%2252%22%20cy%3D%22150%22%20r%3D%2234%22%20fill%3D%22%23ffffff%22%20opacity%3D%220.08%22%2F%3E%3Ctext%20x%3D%2224%22%20y%3D%22100%22%20font-family%3D%22Helvetica%2CArial%2Csans-serif%22%20font-size%3D%2222%22%20font-weight%3D%22600%22%20fill%3D%22%23ffffff%22%3ELead%20well%3C%2Ftext%3E%3C%2Fsvg%3E"
  },
  {
    "id": "media_006",
    "name": "Data & analytics",
    "kind": "image",
    "width": 320,
    "height": 180,
    "url": "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22320%22%20height%3D%22180%22%20viewBox%3D%220%200%20320%20180%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%22%20stop-color%3D%22%230f4f6b%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%233fa8c9%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url%28%23g%29%22%2F%3E%3Ccircle%20cx%3D%22268%22%20cy%3D%2240%22%20r%3D%2246%22%20fill%3D%22%23ffffff%22%20opacity%3D%220.10%22%2F%3E%3Ccircle%20cx%3D%2252%22%20cy%3D%22150%22%20r%3D%2234%22%20fill%3D%22%23ffffff%22%20opacity%3D%220.08%22%2F%3E%3Ctext%20x%3D%2224%22%20y%3D%22100%22%20font-family%3D%22Helvetica%2CArial%2Csans-serif%22%20font-size%3D%2222%22%20font-weight%3D%22600%22%20fill%3D%22%23ffffff%22%3EKnow%20your%20numbers%3C%2Ftext%3E%3C%2Fsvg%3E"
  },
  {
    "id": "media_007",
    "name": "Branch operations",
    "kind": "image",
    "width": 320,
    "height": 180,
    "url": "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22320%22%20height%3D%22180%22%20viewBox%3D%220%200%20320%20180%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%22%20stop-color%3D%22%235a3a10%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23c98f45%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url%28%23g%29%22%2F%3E%3Ccircle%20cx%3D%22268%22%20cy%3D%2240%22%20r%3D%2246%22%20fill%3D%22%23ffffff%22%20opacity%3D%220.10%22%2F%3E%3Ccircle%20cx%3D%2252%22%20cy%3D%22150%22%20r%3D%2234%22%20fill%3D%22%23ffffff%22%20opacity%3D%220.08%22%2F%3E%3Ctext%20x%3D%2224%22%20y%3D%22100%22%20font-family%3D%22Helvetica%2CArial%2Csans-serif%22%20font-size%3D%2222%22%20font-weight%3D%22600%22%20fill%3D%22%23ffffff%22%3EOn%20the%20floor%3C%2Ftext%3E%3C%2Fsvg%3E"
  },
  {
    "id": "media_008",
    "name": "Wellbeing",
    "kind": "image",
    "width": 320,
    "height": 180,
    "url": "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22320%22%20height%3D%22180%22%20viewBox%3D%220%200%20320%20180%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%22%20stop-color%3D%22%236b2050%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23c95a9a%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%22320%22%20height%3D%22180%22%20fill%3D%22url%28%23g%29%22%2F%3E%3Ccircle%20cx%3D%22268%22%20cy%3D%2240%22%20r%3D%2246%22%20fill%3D%22%23ffffff%22%20opacity%3D%220.10%22%2F%3E%3Ccircle%20cx%3D%2252%22%20cy%3D%22150%22%20r%3D%2234%22%20fill%3D%22%23ffffff%22%20opacity%3D%220.08%22%2F%3E%3Ctext%20x%3D%2224%22%20y%3D%22100%22%20font-family%3D%22Helvetica%2CArial%2Csans-serif%22%20font-size%3D%2222%22%20font-weight%3D%22600%22%20fill%3D%22%23ffffff%22%3ETake%20a%20breath%3C%2Ftext%3E%3C%2Fsvg%3E"
  }
];
