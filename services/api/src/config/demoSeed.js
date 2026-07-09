const { BRANCHES } = require("./constants");

function getDemoSeed() {
  const now = new Date().toISOString();
  const branchId = BRANCHES[0].id;

  return {
    users: [
      { id: "admin-1", name: "Demo Admin", phone: "9999999999", role: "admin", username: "admin", password: "admin123" },
      { id: "user-1", name: "Demo Customer", phone: "9000000001", role: "customer" }
    ],
    admins: [
      { id: "admin-1", username: "admin", phone: "9999999999", password: "admin123", name: "Store Admin" }
    ],
    stores: [
      {
        id: "store-1",
        name: "Jai Sri Raghavendra Medicals",
        branch: "Thirupapuliyur",
        address: "Main Road, Thirupapuliyur, Cuddalore – 607002",
        phone: "9943007458",
        timings: "8:00 AM – 10:00 PM",
        mapUrl: "https://maps.app.goo.gl/VKoNZngjxxi27xubA",
        pincode: "607002"
      },
      {
        id: "store-2",
        name: "Suba Sri Raghavendra Medicals",
        branch: "Manjakuppam",
        address: "Near Bus Stand, Manjakuppam, Cuddalore – 607001",
        phone: "9677040046",
        timings: "8:00 AM – 10:00 PM",
        mapUrl: "https://maps.google.com/?q=Manjakuppam+Cuddalore",
        pincode: "607001"
      }
    ],
    medicines: [
      { id: "med-1", name: "Dolo 650", manufacturer: "Micro Labs", composition: "Paracetamol 650mg", category: "Cold & Fever", price: 35, discountPrice: 28, requiresPrescription: false, stockQuantity: 120, branch: "Thirupapuliyur", supplier: "MedPlus Distributors", storageLocation: "Rack A1", imageUrl: "" },
      { id: "med-2", name: "Azithromycin 500", manufacturer: "Cipla", composition: "Azithromycin 500mg", category: "Antibiotic", price: 120, discountPrice: 99, requiresPrescription: true, stockQuantity: 36, branch: "Thirupapuliyur", supplier: "Apollo Distributors", storageLocation: "Rack B3", imageUrl: "" },
      { id: "med-3", name: "Crocin Advance", manufacturer: "GSK", composition: "Paracetamol 500mg", category: "Cold & Fever", price: 30, discountPrice: 24, requiresPrescription: false, stockQuantity: 200, branch: "Thirupapuliyur", supplier: "MedPlus Distributors", storageLocation: "Rack A1", imageUrl: "" },
      { id: "med-4", name: "Pan D", manufacturer: "Alkem", composition: "Pantoprazole 40mg + Domperidone 30mg", category: "Digestive Care", price: 145, discountPrice: 118, requiresPrescription: true, stockQuantity: 80, branch: "Thirupapuliyur", supplier: "Alkem Pharma", storageLocation: "Rack C2", imageUrl: "" },
      { id: "med-5", name: "Shelcal 500", manufacturer: "Torrent Pharma", composition: "Calcium 500mg + Vitamin D3", category: "Vitamins & Supplements", price: 165, discountPrice: 140, requiresPrescription: false, stockQuantity: 60, branch: "Thirupapuliyur", supplier: "Torrent Distributors", storageLocation: "Rack D1", imageUrl: "" },
      { id: "med-6", name: "Volini Spray", manufacturer: "Sun Pharma", composition: "Diclofenac Diethylamine", category: "Pain Relief", price: 220, discountPrice: 195, requiresPrescription: false, stockQuantity: 45, branch: "Thirupapuliyur", supplier: "Sun Pharma Distributors", storageLocation: "Rack E1", imageUrl: "" },
      { id: "med-7", name: "Metformin 500", manufacturer: "USV", composition: "Metformin Hydrochloride 500mg", category: "Diabetes Care", price: 45, discountPrice: 36, requiresPrescription: true, stockQuantity: 150, branch: "Thirupapuliyur", supplier: "USV Pharma", storageLocation: "Rack B1", imageUrl: "" },
      { id: "med-8", name: "Allegra 120", manufacturer: "Sanofi", composition: "Fexofenadine 120mg", category: "Allergy", price: 175, discountPrice: 149, requiresPrescription: false, stockQuantity: 55, branch: "Thirupapuliyur", supplier: "Sanofi India", storageLocation: "Rack A3", imageUrl: "" },
      { id: "med-9", name: "Betadine Solution", manufacturer: "Win Medicare", composition: "Povidone Iodine 5%", category: "Skin Care", price: 85, discountPrice: 72, requiresPrescription: false, stockQuantity: 90, branch: "Thirupapuliyur", supplier: "Win Medicare", storageLocation: "Rack E2", imageUrl: "" },
      { id: "med-10", name: "ORS Electral", manufacturer: "FDC", composition: "Sodium Chloride, Potassium Chloride, Glucose", category: "Digestive Care", price: 22, discountPrice: 18, requiresPrescription: false, stockQuantity: 300, branch: "Thirupapuliyur", supplier: "FDC Ltd", storageLocation: "Rack C1", imageUrl: "" },
      { id: "med-11", name: "Combiflam", manufacturer: "Sanofi", composition: "Ibuprofen 400mg + Paracetamol 325mg", category: "Pain Relief", price: 42, discountPrice: 35, requiresPrescription: false, stockQuantity: 180, branch: "Manjakuppam", supplier: "Sanofi India", storageLocation: "Rack A1", imageUrl: "" },
      { id: "med-12", name: "Amoxicillin 500", manufacturer: "Cipla", composition: "Amoxicillin 500mg", category: "Antibiotic", price: 95, discountPrice: 78, requiresPrescription: true, stockQuantity: 65, branch: "Manjakuppam", supplier: "Cipla Distributors", storageLocation: "Rack B2", imageUrl: "" },
      { id: "med-13", name: "Cetirizine 10mg", manufacturer: "Dr. Reddy's", composition: "Cetirizine Hydrochloride 10mg", category: "Allergy", price: 25, discountPrice: 18, requiresPrescription: false, stockQuantity: 220, branch: "Manjakuppam", supplier: "Dr. Reddy's", storageLocation: "Rack A2", imageUrl: "" },
      { id: "med-14", name: "Glycomet GP 1", manufacturer: "USV", composition: "Metformin 500mg + Glimepiride 1mg", category: "Diabetes Care", price: 130, discountPrice: 110, requiresPrescription: true, stockQuantity: 70, branch: "Manjakuppam", supplier: "USV Pharma", storageLocation: "Rack B1", imageUrl: "" },
      { id: "med-15", name: "Becosules Capsule", manufacturer: "Pfizer", composition: "B-Complex with Vitamin C", category: "Vitamins & Supplements", price: 32, discountPrice: 27, requiresPrescription: false, stockQuantity: 250, branch: "Manjakuppam", supplier: "Pfizer India", storageLocation: "Rack D1", imageUrl: "" },
      { id: "med-16", name: "Moov Cream", manufacturer: "Reckitt", composition: "Diclofenac Diethylamine + Methyl Salicylate", category: "Pain Relief", price: 120, discountPrice: 105, requiresPrescription: false, stockQuantity: 85, branch: "Manjakuppam", supplier: "Reckitt India", storageLocation: "Rack E1", imageUrl: "" },
      { id: "med-17", name: "Pantocid 40", manufacturer: "Sun Pharma", composition: "Pantoprazole 40mg", category: "Digestive Care", price: 110, discountPrice: 89, requiresPrescription: true, stockQuantity: 95, branch: "Manjakuppam", supplier: "Sun Pharma Distributors", storageLocation: "Rack C1", imageUrl: "" },
      { id: "med-18", name: "Limcee Tab", manufacturer: "Abbott", composition: "Vitamin C 500mg", category: "Vitamins & Supplements", price: 18, discountPrice: 15, requiresPrescription: false, stockQuantity: 350, branch: "Thirupapuliyur", supplier: "Abbott India", storageLocation: "Rack D2", imageUrl: "" },
      { id: "med-19", name: "Sinarest", manufacturer: "Centaur Pharma", composition: "Paracetamol + Phenylephrine + CPM + Caffeine", category: "Cold & Fever", price: 38, discountPrice: 32, requiresPrescription: false, stockQuantity: 110, branch: "Thirupapuliyur", supplier: "Centaur Pharma", storageLocation: "Rack A2", imageUrl: "" },
      { id: "med-20", name: "Zincovit Tab", manufacturer: "Apex Lab", composition: "Multivitamin + Multimineral + Zinc", category: "Vitamins & Supplements", price: 115, discountPrice: 95, requiresPrescription: false, stockQuantity: 78, branch: "Manjakuppam", supplier: "Apex Lab", storageLocation: "Rack D2", imageUrl: "" },
      { id: "med-21", name: "Augmentin 625", manufacturer: "GSK", composition: "Amoxicillin 500mg + Clavulanic Acid 125mg", category: "Antibiotic", price: 240, discountPrice: 205, requiresPrescription: true, stockQuantity: 40, branch: "Thirupapuliyur", supplier: "GSK Pharma", storageLocation: "Rack B2", imageUrl: "" },
      { id: "med-22", name: "Vicks VapoRub", manufacturer: "P&G Health", composition: "Menthol + Camphor + Eucalyptus Oil", category: "Cold & Fever", price: 75, discountPrice: 68, requiresPrescription: false, stockQuantity: 130, branch: "Thirupapuliyur", supplier: "P&G Distributors", storageLocation: "Rack A4", imageUrl: "" },
      { id: "med-23", name: "Himalaya Liv.52", manufacturer: "Himalaya", composition: "Caper Bush + Chicory", category: "Digestive Care", price: 130, discountPrice: 115, requiresPrescription: false, stockQuantity: 65, branch: "Manjakuppam", supplier: "Himalaya Drug Co", storageLocation: "Rack C2", imageUrl: "" },
      { id: "med-24", name: "Dermiford Cream", manufacturer: "Mankind", composition: "Clobetasol + Neomycin + Miconazole", category: "Skin Care", price: 95, discountPrice: 82, requiresPrescription: true, stockQuantity: 50, branch: "Thirupapuliyur", supplier: "Mankind Pharma", storageLocation: "Rack E3", imageUrl: "" },
      { id: "med-25", name: "Rantac 150", manufacturer: "J.B. Chemicals", composition: "Ranitidine 150mg", category: "Digestive Care", price: 30, discountPrice: 25, requiresPrescription: false, stockQuantity: 170, branch: "Manjakuppam", supplier: "J.B. Chemicals", storageLocation: "Rack C3", imageUrl: "" },
      { id: "med-26", name: "Insulin Glargine", manufacturer: "Sanofi", composition: "Insulin Glargine 100IU/ml", category: "Diabetes Care", price: 850, discountPrice: 780, requiresPrescription: true, stockQuantity: 15, branch: "Thirupapuliyur", supplier: "Sanofi India", storageLocation: "Fridge R1", imageUrl: "" },
      { id: "med-27", name: "Telmisartan 40", manufacturer: "Glenmark", composition: "Telmisartan 40mg", category: "Heart & BP", price: 85, discountPrice: 70, requiresPrescription: true, stockQuantity: 90, branch: "Thirupapuliyur", supplier: "Glenmark Pharma", storageLocation: "Rack B4", imageUrl: "" },
      { id: "med-28", name: "Amlodipine 5mg", manufacturer: "Cipla", composition: "Amlodipine Besylate 5mg", category: "Heart & BP", price: 40, discountPrice: 32, requiresPrescription: true, stockQuantity: 110, branch: "Manjakuppam", supplier: "Cipla Distributors", storageLocation: "Rack B3", imageUrl: "" },
      { id: "med-29", name: "Dabur Chyawanprash", manufacturer: "Dabur", composition: "Amla + Ayurvedic Herbs", category: "Ayurvedic", price: 325, discountPrice: 285, requiresPrescription: false, stockQuantity: 35, branch: "Thirupapuliyur", supplier: "Dabur India", storageLocation: "Rack F1", imageUrl: "" },
      { id: "med-30", name: "Burnol Cream", manufacturer: "Dr. Morepen", composition: "Aminacrine HCl + Cetrimide", category: "Skin Care", price: 55, discountPrice: 48, requiresPrescription: false, stockQuantity: 75, branch: "Manjakuppam", supplier: "Morepen Labs", storageLocation: "Rack E2", imageUrl: "" },
      { id: "med-31", name: "Disprin Tab", manufacturer: "Reckitt", composition: "Aspirin 350mg", category: "Pain Relief", price: 20, discountPrice: 16, requiresPrescription: false, stockQuantity: 200, branch: "Thirupapuliyur", supplier: "Reckitt India", storageLocation: "Rack A5", imageUrl: "" },
      { id: "med-32", name: "Asthalin Inhaler", manufacturer: "Cipla", composition: "Salbutamol 100mcg", category: "Respiratory", price: 130, discountPrice: 112, requiresPrescription: true, stockQuantity: 25, branch: "Thirupapuliyur", supplier: "Cipla Distributors", storageLocation: "Rack F2", imageUrl: "" }
    ],
    inventory: [],
    orders: [],
    prescriptions: [],
    doctorStatus: {
      doctorName: "Dr. Ravi Kumar",
      status: "active",
      active: true,
      updatedAt: now
    },
    banners: [
      { id: "banner-1", title: "Premium Pharmacy Care", description: "Experience world-class healthcare at Raghavendra Medicals.", imageUrl: "/images/banner1.png", expiryDate: "2026-12-31" },
      { id: "banner-2", title: "Express Home Delivery", description: "Get your medicines delivered in under 60 minutes in Cuddalore.", imageUrl: "/images/banner2.png", expiryDate: "2026-12-31" },
      { id: "banner-3", title: "Expert Consultations", description: "Talk to our qualified pharmacists for personalized health advice.", imageUrl: "/images/banner3.png", expiryDate: "2026-12-31" }
    ],
    healthServices: [
      { id: "hs-1", title: "Free Blood Sugar Test", description: "Walk in for a complimentary blood glucose test. Available at both branches.", price: "FREE", icon: "🩸", active: true, availableAt: "Both Branches", expiryDate: "2026-12-31" },
      { id: "hs-2", title: "Free Blood Pressure Check", description: "Get your BP checked for free at any Raghavendra Medicals branch.", price: "FREE", icon: "❤️", active: true, availableAt: "Both Branches", expiryDate: "2026-12-31" },
      { id: "hs-3", title: "Doctor Consultation", description: "Consult with our in-house doctor. Available during doctor visiting hours.", price: "₹250", icon: "👨‍⚕️", active: true, availableAt: "Thirupapuliyur Branch", expiryDate: null }
    ],
    inventoryLogs: []
  };
}

module.exports = { getDemoSeed };
