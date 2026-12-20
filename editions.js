// Historical results bundled with pivny-ucet (d720e99). Some editions
// used a different order for beer, pub and service in their score sheets.
const editions = [
  {
    id: "h2013",
    year: "2013",
    n: 10,
    flag: "h2013b",
    ms: ["Maroš", "Hepy", "Eduard", "Sali"],
    rows: [
      [
        "Tehelna",
        "Krušovice",
        [
          [1, 2, 3],
          [3, 1, 2],
          [2, 2, 2],
          [2, 2, 2],
        ],
      ],
      [
        "Killer pub",
        "Holba",
        [
          [2, 4, 2],
          [2, 4, 2],
          [2, 3, 2],
          [2, 3, 3],
        ],
      ],
      [
        "Bourbon",
        "Plzeň",
        [
          [3, 3, 2],
          [2, 1, 2],
          [3, 2, 2],
          [3, 3, 1],
        ],
      ],
      [
        "Barcelona",
        "Čierna hora",
        [
          [4, 5, 4],
          [4, 4, 5],
          [4, 4, 4],
          [4, 4, 3],
        ],
      ],
      [
        "Sedma",
        "Bernard",
        [
          [3, 2, 2],
          [2, 3, 1],
          [3, 2, 2],
          [3, 2, 3],
        ],
      ],
      [
        "Catalina",
        "Svijany",
        [
          [2, 1, 2],
          [4, 1, 1],
          [1, 1, 3],
          [1, 1, 2],
        ],
      ],
      [
        "Cheers",
        "Litovel",
        [
          [2, 3, 2],
          [2, 2, 2],
          [2, 2, 2],
          [2, 3, 4],
        ],
      ],
      [
        "Papuča",
        "Šariš Red",
        [
          [4, 5, 5],
          [4, 4, 5],
          [3, 5, 4],
          [3, 4, 4],
        ],
      ],
      [
        "U Bugyho",
        "Staropramen",
        [
          [3, 4, 3],
          [1, 2, 3],
          [2, 3, 3],
          [2, 4, 2],
        ],
      ],
      [
        "Pod Orechom",
        "Pernštejn",
        [
          [3, 4, 3],
          [2, 1, 3],
          [3, 2, 3],
          [2, 4, 3],
        ],
      ],
    ],
    mt: "Karin",
    t: 1,
    no: 3,
    date: "2013",
    dropMem: ["hm_suhrn2013"],
    dropPub: ["hp_uvraha"],
  },
  {
    id: "h2014",
    year: "2014",
    n: 11,
    flag: "h2014",
    ms: ["Roman M.", "Sali", "Ivo", "Maroš", "Hepy", "Eduard"],
    rows: [
      [
        "Tehelna",
        "Krušovice",
        [
          [2, 2, 3],
          [3, 3, 3],
          [2, 3, 3],
          [2, 3, 3],
          [3, 3, 4],
          [2, 3, 2],
        ],
      ],
      [
        "Sedma",
        "Bernard",
        [
          [2, 2, 3],
          [3, 1, 2],
          [3, 2, 2],
          [4, 1, 3],
          [2, 1, 2],
          [3, 2, 2],
        ],
      ],
      [
        "Killer pub",
        "Holba",
        [
          [3, 4, 4],
          [3, 4, 5],
          [3, 3, 4],
          [3, 4, 4],
          [2, 3, 3],
          [3, 3, 4],
        ],
      ],
      [
        "Bourbon",
        "Plzeň",
        [
          [2, 3, 4],
          [1, 3, 2],
          [3, 2, 2],
          [3, 4, 4],
          [2, 3, 2],
          [3, 3, 4],
        ],
      ],
      [
        "Barcelona",
        "Čierna hora",
        [
          [3, 4, 5],
          [3, 3, 4],
          [3, 5, 5],
          [3, 4, 5],
          [3, 5, 5],
          [4, 4, 5],
        ],
      ],
      [
        "Trezor",
        "Šariš",
        [
          [2, 1, 1],
          [3, 3, 2],
          [4, 1, 1],
          [4, 1, 2],
          [4, 1, 1],
          [2, 2, 2],
        ],
      ],
      [
        "Preuger pub",
        "Preuger",
        [
          [4, 5, 5],
          [5, 4, 5],
          [5, 4, 5],
          [3, 4, 5],
          [1, 3, 4],
          [5, 4, 5],
        ],
      ],
      [
        "Papuča",
        "Topoľčany",
        [
          [2, 4, 4],
          [2, 4, 4],
          [4, 4, 3],
          [2, 4, 4],
          [3, 5, 4],
          [3, 4, 4],
        ],
      ],
      [
        "U Bugyho",
        "Staropramen",
        [
          [1, 3, 2],
          [2, 4, 2],
          [2, 3, 2],
          [3, 4, 3],
          [4, 5, 1],
          [2, 3, 2],
        ],
      ],
      [
        "4Play",
        "Zlatý Bažant",
        [
          [1, 1, 1],
          [2, 1, 1],
          [2, 1, 1],
          [2, 1, 1],
          [3, 1, 1],
          [2, 1, 1],
        ],
      ],
      [
        "Cheers",
        "Litovel",
        [
          [2, 3, 1],
          [1, 2, 2],
          [1, 2, 2],
          [1, 2, 2],
          [1, 1, 2],
          [1, 2, 1],
        ],
      ],
    ],
    ord: ["pivo", "obsluha", "krcma"],
    t: 1,
    no: 4,
  },
  {
    id: "h2016",
    year: "2016",
    n: 12,
    flag: "h2016",
    ms: ["Roman M.", "Očko", "Macky", "Maroš", "Balky"],
    rows: [
      [
        "Valhala",
        "Svijany",
        [
          [2, 4, 2],
          [2, 2, 2],
          [3, 3, 2],
          [2, 2, 2],
          [2, 2, 2],
        ],
      ],
      [
        "Tehelna",
        "Radegast",
        [
          [4, 2, 1],
          [3, 3, 3],
          [4, 4, 3],
          [4, 3, 3],
          [3, 4, 2],
        ],
      ],
      [
        "Killer pub",
        "Holba",
        [
          [3, 3, 3],
          [4, 1, 3],
          [3, 2, 2],
          [3, 2, 3],
          [3, 1, 2],
        ],
      ],
      [
        "Cheers",
        "Staropramen",
        [
          [1, 3, 1],
          [1, 3, 3],
          [2, 1, 2],
          [1, 2, 3],
          [2, 1, 3],
        ],
      ],
      [
        "4Play",
        "Gambrinus",
        [
          [2, 1, 2],
          [3, 1, 3],
          [2, 1, 1],
          [3, 1, 1],
          [3, 1, 2],
        ],
      ],
      [
        "Miki bar",
        "Kozel",
        [
          [1, 2, 2],
          [3, 1, 3],
          [1, 1, 3],
          [2, 1, 3],
          [1, 1, 2],
        ],
      ],
      [
        "Golem pub",
        "Budvar",
        [
          [1, 4, 4],
          [3, 3, 3],
          [3, 2, 3],
          [1, 3, 4],
          [1, 2, 2],
        ],
      ],
      [
        "Septima",
        "Topvar",
        [
          [3, 5, 3],
          [4, 2, 3],
          [3, 2, 4],
          [4, 4, 4],
          [1, 2, 2],
        ],
      ],
      [
        "Pizza Royal",
        "Bernard",
        [
          [1, 3, 1],
          [2, 2, 1],
          [2, 2, 1],
          [2, 4, 1],
          [1, 1, 1],
        ],
      ],
      [
        "Pod Orechom",
        "Pernštejn",
        [
          [1, 2, 1],
          [2, 1, 1],
          [3, 1, 1],
          [2, 3, 1],
          [2, 1, 1],
        ],
      ],
      [
        "U Bugyho",
        "Plzeň",
        [
          [2, 3, 2],
          [4, 2, 3],
          [2, 2, 2],
          [2, 2, 2],
          [1, 1, 1],
        ],
      ],
      [
        "Trezor",
        "Šariš",
        [
          [3, 3, 2],
          [3, 2, 3],
          [3, 2, 2],
          [2, 2, 2],
          [1, 1, 1],
        ],
      ],
    ],
    ord: ["pivo", "obsluha", "krcma"],
    t: 1,
    no: 5,
  },
  {
    id: "h2018",
    year: "2018",
    n: 10,
    flag: "h2018",
    ms: ["Eduard", "Roman M.", "Maroš", "Očko"],
    rows: [
      [
        "Valhala",
        "Svijany",
        [
          [1, 3, 3],
          [3, 4, 3],
          [1, 3, 3],
          [2, 3, 3],
        ],
      ],
      [
        "Cheers",
        "Litovel",
        [
          [3, 3, 3],
          [4, 5, 2],
          [3, 3, 3],
          [3, 4, 3],
        ],
      ],
      [
        "Killer pub",
        "Topvar",
        [
          [2, 3, 4],
          [1, 4, 4],
          [3, 2, 4],
          [1, 2, 3],
        ],
      ],
      [
        "Tehelna",
        "Staropramen",
        [
          [4, 2, 3],
          [2, 3, 4],
          [3, 2, 4],
          [3, 3, 3],
        ],
      ],
      [
        "Dráčik",
        "Holba",
        [
          [2, 2, 2],
          [1, 1, 2],
          [2, 3, 2],
          [2, 4, 2],
        ],
      ],
      [
        "U Bugyho",
        "Radegast",
        [
          [2, 3, 3],
          [2, 3, 1],
          [2, 2, 3],
          [2, 1, 2],
        ],
      ],
      [
        "Kozlovna",
        "Kozel",
        [
          [3, 3, 3],
          [2, 3, 3],
          [2, 2, 3],
          [2, 2, 3],
        ],
      ],
      [
        "Pizza Royal",
        "Bernard",
        [
          [4, 5, 3],
          [4, 4, 1],
          [4, 5, 4],
          [4, 5, 2],
        ],
      ],
      [
        "Q Pub",
        "Gambrinus",
        [
          [3, 2, 2],
          [3, 1, 2],
          [3, 1, 3],
          [3, 1, 1],
        ],
      ],
      [
        "Trezor",
        "Plzeň",
        [
          [3, 4, 3],
          [3, 3, 3],
          [4, 4, 3],
          [4, 3, 3],
        ],
      ],
    ],
    ord: ["pivo", "obsluha", "krcma"],
    mt: "Dominika (Dráčik)",
    mw: "Dráčik",
    t: 1,
    no: 6,
  },
  {
    id: "h2020",
    year: "2020",
    n: 10,
    flag: "h2020",
    ms: ["Roman M.", "Eduard", "Očko", "Maroš", "Balky"],
    rows: [
      [
        "Camelot",
        "Budvar 12",
        [
          [2, 4, 3],
          [2, 3, 3],
          [2, 2, 3],
          [3, 2, 3],
          [2, 2, 4],
        ],
      ],
      [
        "Kozlovna",
        "Kozel 11",
        [
          [1, 3, 2],
          [3, 3, 2],
          [2, 3, 3],
          [4, 4, 4],
          [2, 3, 3],
        ],
      ],
      [
        "Pod Orechom",
        "Martins 12",
        [
          [5, 1, 1],
          [3, 2, 1],
          [2, 1, 1],
          [3, 2, 1],
          [2, 2, 1],
        ],
      ],
      [
        "Golem pub",
        "Pernštejn",
        [
          [4, 4, 4],
          [4, 2, 4],
          [2, 3, 2],
          [3, 2, 4],
          [2, 2, 3],
        ],
      ],
      [
        "Miki bar",
        "Gambrinus 11",
        [
          [3, 2, 2],
          [3, 2, 2],
          [3, 2, 2],
          [4, 2, 2],
          [3, 1, 2],
        ],
      ],
      [
        "U Hroša",
        "Corgoň 12",
        [
          [5, 5, 5],
          [4, 5, 5],
          [4, 4, 4],
          [4, 5, 5],
          [4, 4, 5],
        ],
      ],
      [
        "Cheers",
        "Litovel 12",
        [
          [3, 2, 2],
          [2, 2, 2],
          [2, 2, 2],
          [2, 2, 2],
          [3, 1, 3],
        ],
      ],
      [
        "Valhala",
        "Svijany 12",
        [
          [2, 3, 3],
          [3, 3, 2],
          [1, 1, 2],
          [2, 3, 3],
          [2, 2, 2],
        ],
      ],
      [
        "Tehelna",
        "Radegast 12",
        [
          [2, 3, 3],
          [2, 3, 3],
          [1, 1, 2],
          [2, 2, 4],
          [3, 3, 3],
        ],
      ],
      [
        "Dráčik",
        "Holba 12",
        [
          [1, 2, 1],
          [3, 2, 2],
          [2, 2, 2],
          [3, 2, 1],
          [2, 3, 1],
        ],
      ],
    ],
    ord: ["pivo", "obsluha", "krcma"],
    t: 1,
    no: 7,
  },
  {
    id: "h2022",
    year: "2022",
    n: 12,
    flag: "h2022",
    ms: ["Roman M.", "Macky", "Maroš", "Očko", "Roman Č."],
    rows: [
      [
        "Panský pivovar",
        "Orol 12",
        [
          [3, 2, 3],
          [3, 3, 4],
          [4, 4, 4],
          [3, 3, 3],
          [3, 3, 5],
        ],
      ],
      [
        "Slávia",
        "Staropramen 12",
        [
          [2, 4, 2],
          [2, 3, 2],
          [3, 3, 3],
          [2, 2, 2],
          [2, 4, 4],
        ],
      ],
      [
        "Sedma",
        "Bernard 12",
        [
          [2, 2, 3],
          [3, 2, 3],
          [3, 2, 3],
          [3, 3, 5],
          [4, 3, 3],
        ],
      ],
      [
        "Camelot",
        "Galgenberg 12",
        [
          [4, 2, 2],
          [2, 4, 2],
          [2, 2, 2],
          [2, 2, 2],
          [1, 2, 2],
        ],
      ],
      [
        "Trezor",
        "Kozel 11",
        [
          [1, 3, 2],
          [2, 3, 2],
          [2, 3, 2],
          [2, 3, 2],
          [2, 3, 3],
        ],
      ],
      [
        "Septima",
        "Svijany 11",
        [
          [1, 2, 1],
          [2, 4, 2],
          [2, 3, 1],
          [2, 2, 1],
          [2, 4, 1],
        ],
      ],
      [
        "Pod Orechom",
        "Martins 12",
        [
          [4, 1, 1],
          [2, 3, 2],
          [2, 1, 1],
          [2, 3, 1],
          [3, 1, 2],
        ],
      ],
      [
        "Golem pub",
        "Topvar 12",
        [
          [2, 3, 2],
          [3, 4, 3],
          [2, 2, 2],
          [2, 2, 2],
          [3, 4, 4],
        ],
      ],
      [
        "Prievidzká piváreň",
        "Radegast 12",
        [
          [1, 1, 3],
          [3, 4, 3],
          [2, 3, 1],
          [3, 3, 3],
          [3, 3, 4],
        ],
      ],
      [
        "Piano",
        "Plzeň 12",
        [
          [1, 3, 4],
          [4, 3, 4],
          [4, 3, 3],
          [3, 3, 3],
          [2, 2, 4],
        ],
      ],
      [
        "Best Pub",
        "Bažant 73 12",
        [
          [1, 4, 4],
          [2, 3, 3],
          [2, 4, 4],
          [2, 2, 2],
          [3, 3, 3],
        ],
      ],
      [
        "Cheers",
        "Litovel 12",
        [
          [2, 2, 2],
          [2, 3, 2],
          [2, 2, 2],
          [1, 1, 1],
          [1, 2, 2],
        ],
      ],
    ],
    mt: "Sl. Mláková",
    t: 1,
    no: 8,
  },
  {
    id: "h2023w",
    year: "2023 zima",
    n: 10,
    flag: "h2023w",
    ms: ["Očko", "Roman M.", "Maroš", "Eduard", "Balky"],
    rows: [
      [
        "Hornonitriansky klub",
        "Krušovice 12",
        [
          [1, 2, 2],
          [1, 4, 4],
          [2, 4, 2],
          [3, 3, 3],
          [1, 2, 1],
        ],
      ],
      [
        "U Kmotra",
        "Martins 12",
        [
          [2, 2, 2],
          [4, 2, 1],
          [3, 3, 3],
          [2, 3, 2],
          [2, 2, 1],
        ],
      ],
      [
        "Tehelna",
        "Pardubice 12",
        [
          [2, 2, 3],
          [1, 1, 3],
          [3, 2, 3],
          [2, 1, 3],
          [2, 2, 2],
        ],
      ],
      [
        "Q Pub",
        "Radegast 12",
        [
          [3, 3, 2],
          [2, 2, 1],
          [3, 3, 3],
          [2, 2, 3],
          [3, 2, 1],
        ],
      ],
      [
        "Miki bar",
        "Plzeň (tanková) 12",
        [
          [3, 3, 4],
          [3, 3, 3],
          [4, 4, 3],
          [2, 3, 4],
          [2, 2, 2],
        ],
      ],
      [
        "Papuča",
        "Kozel 11",
        [
          [3, 4, 4],
          [4, 5, 5],
          [4, 4, 4],
          [4, 4, 4],
          [3, 3, 3],
        ],
      ],
      [
        "Osma",
        "Topvar 12",
        [
          [4, 2, 2],
          [3, 1, 2],
          [5, 3, 3],
          [5, 2, 3],
          [2, 2, 1],
        ],
      ],
      [
        "Septima",
        "Svijany 11",
        [
          [2, 2, 1],
          [2, 2, 2],
          [2, 3, 2],
          [1, 3, 2],
          [2, 2, 1],
        ],
      ],
      [
        "Camelot",
        "Galgenberg 12",
        [
          [2, 3, 2],
          [4, 3, 1],
          [1, 3, 2],
          [1, 3, 2],
          [1, 1, 1],
        ],
      ],
      [
        "Sedma",
        "Bernard 12",
        [
          [3, 3, 3],
          [2, 1, 3],
          [2, 3, 2],
          [2, 4, 3],
          [2, 3, 3],
        ],
      ],
    ],
    date: "20. 1. 2023",
    mt: "Peťa z Q-Pubu",
    mw: "Q Pub",
    t: 1,
    no: 9,
  },
  {
    id: "h2023s",
    year: "2023",
    n: 10,
    flag: "h2023s",
    ms: ["Roman M.", "Maroš", "Eduard", "Balky", "Očko", "Macky"],
    rows: [
      [
        "Edgars",
        "Urpiner 12",
        [
          [3, 1, 2],
          [3, 2, 1],
          [3, 2, 2],
          [3, 2, 2],
          [3, 3, 2],
          [3, 3, 2],
        ],
      ],
      [
        "Tramtária",
        "Rytier – Svijany 12",
        [
          [2, 3, 2],
          [3, 2, 2],
          [3, 3, 2],
          [2, 2, 1],
          [3, 3, 1],
          [3, 3, 4],
        ],
      ],
      [
        "U Lacku",
        "Radegast 12",
        [
          [1, 5, 4],
          [2, 5, 1],
          [2, 4, 1],
          [2, 4, 1],
          [2, 4, 2],
          [2, 4, 2],
        ],
      ],
      [
        "Divadlo",
        "Staropramen 12",
        [
          [2, 3, 5],
          [3, 4, 5],
          [3, 3, 4],
          [3, 3, 4],
          [4, 2, 4],
          [2, 3, 4],
        ],
      ],
      [
        "Piccolo",
        "Krušovice 10",
        [
          [4, 5, 5],
          [4, 3, 4],
          [4, 4, 5],
          [3, 4, 4],
          [4, 4, 4],
          [4, 4, 5],
        ],
      ],
      [
        "Detvan",
        "Corgoň 12",
        [
          [2, 5, 5],
          [3, 3, 2],
          [3, 3, 2],
          [4, 4, 4],
          [3, 4, 3],
          [3, 4, 3],
        ],
      ],
      [
        "Woodstock PD",
        "Chotěboř 10",
        [
          [2, 1, 2],
          [4, 2, 2],
          [4, 2, 3],
          [3, 2, 3],
          [4, 2, 2],
          [4, 2, 2],
        ],
      ],
      [
        "U Bugyho",
        "Plzeň 12",
        [
          [2, 1, 3],
          [2, 3, 2],
          [3, 3, 3],
          [3, 2, 2],
          [3, 3, 3],
          [2, 3, 4],
        ],
      ],
      [
        "U Valacha",
        "Kozel 11",
        [
          [3, 3, 3],
          [3, 3, 2],
          [3, 4, 2],
          [4, 3, 3],
          [3, 2, 1],
          [3, 3, 2],
        ],
      ],
      [
        "Kaleráb 2.0",
        "Rohozec 11",
        [
          [4, 3, 4],
          [2, 3, 3],
          [4, 3, 3],
          [3, 3, 2],
          [3, 3, 3],
          [4, 4, 3],
        ],
      ],
    ],
    mt: "Lenka",
    t: 2,
    no: 9,
  },
  {
    year: "2024",
    n: 10,
    date: "28. 6. 2024",
    flag: "h2024",
    mw: "Central pub",
    ms: ["Balky", "Macky", "Majdo", "Očko", "Roman M.", "Maroš"],
    rows: [
      [
        "U Kmotra",
        "Baník 12",
        [
          [4, 3, 2],
          [3, 3, 2],
          [2, 3, 4],
          [3, 3, 3],
          [3, 4, 4],
          [3, 3, 2],
        ],
      ],
      [
        "Tehelna",
        "Šariš 12",
        [
          [3, 2, 3],
          [2, 3, 3],
          [4, 3, 4],
          [3, 3, 3],
          [3, 3, 4],
          [3, 3, 2],
        ],
      ],
      [
        "U Bugyho",
        "Radegast 12",
        [
          [2, 2, 2],
          [2, 2, 2],
          [2, 2, 4],
          [3, 2, 2],
          [1, 2, 3],
          [2, 2, 1],
        ],
      ],
      [
        "Central pub",
        "Bradáč 12",
        [
          [1, 2, 1],
          [2, 3, 2],
          [2, 2, 2],
          [2, 3, 2],
          [4, 3, 1],
          [1, 3, 2],
        ],
      ],
      [
        "Pohostinstvo Drevenica",
        "Staropramen 11",
        [
          [2, 4, 1],
          [4, 4, 3],
          [4, 5, 3],
          [5, 4, 3],
          [3, 5, 1],
          [4, 4, 2],
        ],
      ],
      [
        "Detvan",
        "Corgoň 12",
        [
          [3, 4, 2],
          [3, 4, 4],
          [3, 3, 3],
          [4, 4, 4],
          [2, 5, 3],
          [2, 3, 3],
        ],
      ],
      [
        "Woodstock PD",
        "Čierna hora 10",
        [
          [3, 2, 1],
          [3, 2, 2],
          [4, 3, 3],
          [3, 2, 1],
          [5, 2, 2],
          [4, 1, 2],
        ],
      ],
      [
        "Top Café",
        "Kaltenecker 11",
        [
          [2, 1, 1],
          [3, 1, 2],
          [4, 2, 2],
          [3, 1, 1],
          [4, 1, 1],
          [4, 1, 2],
        ],
      ],
      [
        "Kozlovna",
        "Kozel tank 11",
        [
          [2, 2, 2],
          [3, 3, 3],
          [4, 2, 3],
          [4, 2, 3],
          [3, 2, 3],
          [4, 2, 3],
        ],
      ],
      [
        "Septima",
        "Svijany",
        [
          [2, 3, 1],
          [3, 3, 3],
          [2, 3, 3],
          [2, 3, 3],
          [2, 1, 4],
          [1, 2, 2],
        ],
      ],
    ],
    id: "h2024",
    t: 1,
    no: 10,
  },
  {
    year: "2026",
    n: 12,
    date: "27. 6. 2026",
    flag: "hist1",
    mw: "Central pub",
    ms: ["Roman M.", "Roman Č.", "Maroš", "Macky", "Balky", "Rado"],
    rows: [
      [
        "Prievidzká piváreň",
        "Radegast tank",
        [
          [3, 2, 2],
          [2, 4, 4],
          [2, 3, 2],
          [3, 2, 3],
          [2, 2, 3],
          [3, 2, 4],
        ],
      ],
      [
        "Piano",
        "Šariš Unikát 11",
        [
          [1, 2, 3],
          [2, 3, 2],
          [1, 3, 3],
          [1, 3, 3],
          [1, 3, 2],
          [2, 2, 3],
        ],
      ],
      [
        "U Lacku",
        "Plzeň 12",
        [
          [3, 5, 5],
          [3, 5, 4],
          [4, 4, 4],
          [3, 4, 4],
          [2, 4, 1],
          [2, 3, 3],
        ],
      ],
      [
        "Tehelna",
        "Saris unikát 11",
        [
          [3, 1, 2],
          [3, 2, 2],
          [2, 2, 2],
          [2, 2, 2],
          [3, 2, 2],
          [2, 2, 2],
        ],
      ],
      [
        "Killer pub",
        "Holba 11",
        [
          [4, 5, 4],
          [4, 3, 3],
          [4, 4, 3],
          [4, 3, 3],
          [4, 4, 2],
          [3, 3, 2],
        ],
      ],
      [
        "Paputchka",
        "Budvar IPA",
        [
          [5, 2, 1],
          [2, 3, 2],
          [3, 3, 2],
          [3, 2, 2],
          [3, 2, 2],
          [2, 2, 1],
        ],
      ],
      [
        "Central pub",
        "Bradáč 12",
        [
          [1, 1, 1],
          [2, 2, 2],
          [2, 2, 2],
          [2, 2, 2],
          [2, 2, 1],
          [2, 2, 2],
        ],
      ],
      [
        "Pod Orechom",
        "Starigáň 10",
        [
          [4, 1, 4],
          [3, 2, 3],
          [4, 1, 2],
          [3, 2, 3],
          [2, 1, 2],
          [3, 1, 3],
        ],
      ],
      [
        "Septima",
        "Svijany",
        [
          [2, 2, 1],
          [2, 3, 2],
          [2, 2, 2],
          [2, 3, 2],
          [2, 3, 1],
          [3, 3, 2],
        ],
      ],
      [
        "Camelot",
        "Galgenberg 12",
        [
          [2, 3, 3],
          [1, 3, 3],
          [2, 3, 2],
          [1, 3, 3],
          [1, 3, 3],
          [2, 2, 2],
        ],
      ],
      [
        "Panský pivovar",
        "Orol",
        [
          [1, 2, 2],
          [2, 2, 3],
          [2, 2, 2],
          [2, 2, 3],
          [1, 2, 1],
          [1, 1, 3],
        ],
      ],
      [
        "Slávia",
        "Březňák 10",
        [
          [3, 2, 2],
          [2, 2, 3],
          [2, 2, 2],
          [2, 2, 3],
          [2, 2, 1],
          [1, 2, 2],
        ],
      ],
    ],
    id: "h2026",
    t: 1,
    no: 11,
  },
];

// Called for a new local account or a new V2 room only. Never merge
// these defaults into a real room, whose prices, names and results can differ.
export function seedEditions(data, norm) {
  const pubIds = new Map(
    Object.entries(data.pubs).map(([id, p]) => [norm(p.name), id]),
  );
  // V1 compared every score sheet against the same starting beer list.
  // The edition-specific keys are also used by the beer settings.
  const startingBeers = new Map(
    Object.entries(data.pubs).map(([id, pub]) => [
      id,
      Object.values(pub.beers),
    ]),
  );
  const slug = (name) => norm(name).replace(/[^a-z0-9]/g, "");
  for (const {
    id,
    year,
    n,
    t,
    no,
    date,
    mt,
    mw,
    ms,
    rows,
    ord,
    flag,
  } of editions) {
    const categories = ord || ["pivo", "krcma", "obsluha"];
    const members = ms.map((name, i) => {
      const mid = "hm_" + slug(name);
      data.mem[mid] ??= { name, t: 500 + i };
      return mid;
    });
    const edition = { year, n, t, no, lock: true, pubs: {} };
    if (date) edition.date = date;
    if (mt) edition.mt = mt;
    data.ed[id] = edition;
    const ratings = (data.rt[id] = {});
    rows.forEach(([name, beer, grades], i) => {
      const pid = pubIds.get(norm(name)) || "hp_" + slug(name);
      pubIds.set(norm(name), pid);
      const pub = (data.pubs[pid] ??= {
        name,
        area: "",
        t: 2000 + i,
        beers: {},
      });
      const beers = startingBeers.get(pid) ?? Object.values(pub.beers);
      if (!beers.some((b) => norm(b.name) === norm(beer))) {
        pub.beers["h" + id] = { name: beer, t: 99 };
      }
      edition.pubs[pid] = { t: i + 1, beer };
      const scores = (ratings[pid] = { pivo: {}, krcma: {}, obsluha: {} });
      grades.forEach((triple, index) => {
        categories.forEach((category, pos) => {
          if (triple[pos] != null)
            scores[category][members[index]] = triple[pos];
        });
      });
    });
    if (mw && pubIds.has(norm(mw))) edition.mw = pubIds.get(norm(mw));
    data.meta[flag] = true;
  }
}
