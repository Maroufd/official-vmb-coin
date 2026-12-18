// Official VMB Coin: az oldal beállításai.
// Ezt a fájlt kell szerkeszteni, ha változik a coin, a tárca vagy a nyereménytábla.
// Ide SOHA ne kerüljön seed phrase vagy privát kulcs: csak publikus címek.

export const CONFIG = {
  coinName: "Official VMB Coin",
  ticker: "VMB",
  slogan: "Very Much Bullish.",

  // A coin contract címe (mint, "CA") a pump.fun-ról. Üresen: "hamarosan indul".
  mint: "Enm2DZtvo8JvKhA3bQE3UNvHTpdyWEZtBG3hT37dpump",

  // Az ajándéktárca publikus címe, ebből fizeti Bence a nyereményeket.
  prizeWallet: "9Hz6gXtDkxfZsjfMypqibbCgZchFU33CYKnWUiFG2Vgo",

  // Opcionális Solana RPC URL (pl. egy ingyenes Helius kulccsal), az élő
  // nyereményalap-egyenleghez. Üresen az oldal nem kérdez le semmit a láncról.
  rpcUrl: "",

  giftTitle: "Bence, ez a tiéd.",
  giftMessage:
    "Saját coin, saját kerék, saját nyereményalap. Te vagy a bank: minden nap " +
    "jöhetnek a pörgetők, te fizeted a nyereményt, és te döntöd el, mekkora a jackpot. " +
    "Kezeld felelősen, és pörgess bátran.",
  giftFrom: "Dani",

  // A kerék szeletei, óramutató járása szerint, a mutatótól indulva.
  // weight: a szelet esélye (és egyben a mérete a keréken). amount: nyeremény VMB-ben.
  segments: [
    { label: "JACKPOT", amount: 500000, weight: 1 },
    { label: "BUKTA", amount: 0, weight: 5 },
    { label: "10K", amount: 10000, weight: 4 },
    { label: "1K", amount: 1000, weight: 5 },
    { label: "25K", amount: 25000, weight: 4 },
    { label: "BUKTA", amount: 0, weight: 5 },
    { label: "5K", amount: 5000, weight: 6 },
    { label: "1K", amount: 1000, weight: 5 },
    { label: "50K", amount: 50000, weight: 2 },
    { label: "BUKTA", amount: 0, weight: 5 },
    { label: "10K", amount: 10000, weight: 4 },
    { label: "1K", amount: 1000, weight: 5 },
    { label: "5K", amount: 5000, weight: 6 },
    { label: "BUKTA", amount: 0, weight: 5 },
    { label: "100K", amount: 100000, weight: 2 },
    { label: "1K", amount: 1000, weight: 5 },
    { label: "25K", amount: 25000, weight: 4 },
    { label: "BUKTA", amount: 0, weight: 5 },
    { label: "5K", amount: 5000, weight: 6 },
    { label: "1K", amount: 1000, weight: 5 },
    { label: "10K", amount: 10000, weight: 4 },
    { label: "50K", amount: 50000, weight: 2 },
    { label: "BUKTA", amount: 0, weight: 5 },
  ],
};
