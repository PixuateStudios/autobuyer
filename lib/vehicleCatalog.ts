const CATALOG: Record<string, string[]> = {
  Acura: ["ILX", "Integra", "MDX", "RDX", "TLX", "ZDX"],
  Audi: ["A3", "A4", "A5", "A6", "A7", "A8", "Q3", "Q5", "Q7", "Q8", "e-tron"],
  BMW: ["2 Series", "3 Series", "4 Series", "5 Series", "7 Series", "8 Series", "X1", "X3", "X5", "X7", "i4", "iX"],
  Buick: ["Enclave", "Encore", "Encore GX", "Envision", "Envista"],
  Cadillac: ["CT4", "CT5", "Escalade", "LYRIQ", "XT4", "XT5", "XT6"],
  Chevrolet: ["Blazer", "Bolt", "Camaro", "Colorado", "Corvette", "Equinox", "Malibu", "Silverado", "Suburban", "Tahoe", "Trailblazer", "Traverse", "Trax"],
  Chrysler: ["300", "Pacifica"],
  Dodge: ["Charger", "Challenger", "Durango", "Hornet"],
  Ford: ["Bronco", "Bronco Sport", "Edge", "Escape", "Expedition", "Explorer", "F-150", "Maverick", "Mustang", "Ranger", "Super Duty"],
  Genesis: ["G70", "G80", "G90", "GV60", "GV70", "GV80"],
  GMC: ["Acadia", "Canyon", "Sierra", "Terrain", "Yukon"],
  Honda: ["Accord", "Civic", "CR-V", "HR-V", "Odyssey", "Passport", "Pilot", "Ridgeline"],
  Hyundai: ["Elantra", "Ioniq 5", "Ioniq 6", "Kona", "Palisade", "Santa Cruz", "Santa Fe", "Sonata", "Tucson", "Venue"],
  Infiniti: ["Q50", "Q60", "QX50", "QX55", "QX60", "QX80"],
  Jeep: ["Cherokee", "Compass", "Gladiator", "Grand Cherokee", "Renegade", "Wagoneer", "Wrangler"],
  Kia: ["Carnival", "EV6", "EV9", "Forte", "K5", "Niro", "Seltos", "Sorento", "Soul", "Sportage", "Stinger", "Telluride"],
  "Land Rover": ["Defender", "Discovery", "Range Rover", "Range Rover Sport", "Range Rover Velar"],
  Lexus: ["ES", "GX", "IS", "LC", "LS", "LX", "NX", "RX", "RZ", "TX", "UX"],
  Lincoln: ["Aviator", "Corsair", "Nautilus", "Navigator"],
  Mazda: ["CX-30", "CX-5", "CX-50", "CX-70", "CX-90", "Mazda3", "MX-5"],
  "Mercedes-Benz": ["A-Class", "C-Class", "E-Class", "S-Class", "GLA", "GLB", "GLC", "GLE", "GLS", "EQE", "EQS"],
  Mini: ["Clubman", "Convertible", "Countryman", "Hardtop"],
  Mitsubishi: ["Eclipse Cross", "Mirage", "Outlander", "RVR"],
  Nissan: ["Altima", "Armada", "Frontier", "Kicks", "Leaf", "Murano", "Pathfinder", "Rogue", "Sentra", "Titan", "Versa", "Z"],
  Porsche: ["718", "911", "Cayenne", "Macan", "Panamera", "Taycan"],
  Ram: ["1500", "2500", "3500", "ProMaster"],
  Subaru: ["Ascent", "BRZ", "Crosstrek", "Forester", "Impreza", "Legacy", "Outback", "Solterra", "WRX"],
  Tesla: ["Model 3", "Model S", "Model X", "Model Y", "Cybertruck"],
  Toyota: ["4Runner", "Camry", "Corolla", "Corolla Cross", "Crown", "GR86", "Grand Highlander", "Highlander", "Prius", "RAV4", "Sequoia", "Sienna", "Tacoma", "Tundra", "Venza"],
  Volkswagen: ["Atlas", "Golf", "ID.4", "Jetta", "Taos", "Tiguan"],
  Volvo: ["C40", "EX30", "EX90", "S60", "S90", "V60", "XC40", "XC60", "XC90"],
};

export const VEHICLE_MAKES = Object.keys(CATALOG);

function matchList(list: string[], query: string, limit: number) {
  const q = query.trim().toLowerCase();
  const ranked = q ? list.filter((item) => item.toLowerCase().includes(q)) : list;
  return ranked.slice(0, limit);
}

export function suggestMakes(query: string) {
  return matchList(VEHICLE_MAKES, query, 50);
}

export function modelsForMake(make: string) {
  const known = VEHICLE_MAKES.find((item) => item.toLowerCase() === make.trim().toLowerCase());
  return known ? CATALOG[known] : [];
}

export function suggestModels(make: string, query: string) {
  return matchList(modelsForMake(make), query, 50);
}

export function canonicalName(list: string[], value: string) {
  const hit = list.find((item) => item.toLowerCase() === value.trim().toLowerCase());
  return hit ?? value;
}
