/** Names the bill scanner looks for. Only a help for reading: any brand can be typed in, and none is endorsed. */
export const knownBrands = [
  "Acer", "Aquaguard", "AO Smith", "A.O. Smith", "Apple", "Asus", "Atomberg", "Bajaj", "Blue Star", "Blue Pure", "boAt", "Bosch", "Bose", "BPL", "Butterfly",
  "Canon", "Carrier", "Cosmic Byte", "Crompton", "Daikin", "Dell", "Duroflex", "Dyson", "Electrolux", "Elica", "Epson", "Eureka Forbes", "Exide", "Faber", "Godrej",
  "Google", "Haier", "Havells", "Hindware", "Hisense", "Hitachi", "Honor", "HP", "IFB", "Infinix", "iQOO", "JBL", "Kaff", "Kelvinator", "Kent", "Kenstar",
  "Kutchina", "Lenovo", "LG", "Livpure", "Lloyd", "Luminous", "Marshall", "Microtek", "Microsoft", "Midea", "Mitsubishi", "Morphy Richards", "Motorola",
  "MSI", "Nikon", "Nilkamal", "Nokia", "Nothing", "O General", "Onida", "OnePlus", "Oppo", "Orient", "Panasonic", "Philips", "Pigeon", "Poco", "Prestige",
  "Preethi", "Pureit", "Racold", "Realme", "Redmi", "Samsung", "Sansui", "Sharp", "Siemens", "Sleepwell", "Sony", "Sujata", "Symphony", "TCL", "Tecno",
  "Thomson", "Toshiba", "TTK", "Urban Company", "Usha", "V-Guard", "Venus", "Videocon", "Vivo", "Voltas", "Wakefit", "Whirlpool", "Wipro", "Wonderchef",
  "Xiaomi", "Zunroof",
];

/** Words in a product's name that say which category it belongs to. The first match wins. */
export const categoryWords: [slug: string, words: RegExp][] = [
  ["refrigerators", /refrigerator|fridge|freezer|\bref\b/i],
  ["washing-machines", /washing machine|washer|dryer|top ?load|front ?load/i],
  ["water-purifiers", /water purifier|purifier.*\b(ro|uv)\b|\bro\b.*(water|purifier|uv|\d+ ?l)/i],
  ["geysers", /geyser|water heater/i],
  ["air-conditioners", /air ?conditioner|\b(split|window|inverter|portable)\b.*\ba\/?c\b|\ba\/?c\b.*\bton\b|\bton\b.*\ba\/?c\b/i],
  ["televisions", /television|\b(led|smart|oled|qled|google|android|uhd|4k)\b.*\btv\b/i],
  ["laptops", /laptop|notebook|macbook|chromebook|thinkpad|ideapad|vivobook/i],
  ["smartphones", /smart ?phone|mobile phone|iphone|\bgalaxy [asmzf]\d|\b\d{1,2} ?gb ?\/ ?\d{2,4} ?gb\b|\b[45]g\b.*\bgb\b/i],
  ["kitchen-appliances", /mixer|grinder|microwave|\botg\b|oven|chimney|\bhob\b|induction|kettle|toaster|juicer|blender|dishwasher|air fryer|cooker|cooktop|gas stove|coffee/i],
  ["furniture", /sofa|mattress|wardrobe|almirah|dining table|\b(study|office|coffee|side) table\b|\bchair\b|\bcot\b|\bbed\b|bookshelf|recliner/i],
  ["other-electronics", /\bfan\b|cooler|inverter|battery|ups\b|camera|printer|router|speaker|soundbar|headphone|earbud|earphone|smart ?watch|tablet|ipad|monitor|vacuum|\biron\b|air purifier|stabili[sz]er/i],
];
