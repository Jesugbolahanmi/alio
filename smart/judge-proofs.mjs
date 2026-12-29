// Historical records only. Never a live quote, entitlement or new payment.
export const judgeProofs=Object.freeze([
  {
    "title": "Zero USDC, exact USDC settlement",
    "scope": "HOSTED API TEST",
    "sources": "EURC + XLM",
    "amount": "1.0000000",
    "settlement": {
      "type": "credit_alphanum4",
      "code": "USDC",
      "issuer": "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
    },
    "hash": "868e13583cc751fe30ac0fcb7754178f7a949008a66d5c1eb1980bd493eb634c",
    "ledger": 6482805,
    "at": "2026-12-28T06:01:26Z",
    "buyer": "GBSWU6FUDNZIDGIM3ZSKAYKH6O5CYRCDBXEBX2NMSZJQMYDTPJSVH5S7",
    "merchant": "GBRQ2ZOO454PO54ZCADVQM4BQYZ5NHUCMCOG57O7MHXVAAAHNIG24Z5K",
    "before": "48.0000000",
    "after": "49.0000000",
    "delivery": {
      "filename": "alio-checkout-field-guide.txt",
      "digest": "d48e756c5e33c59a591df0fd71254f8dbc0cbba36063ba4596aa5b2c74985b02"
    },
    "evidence": "https://github.com/Jesugbolahanmi/alio/blob/9474691b234ff32c4bd32d1e778959c75cbf6499/evidence/live-multiasset/zero-usdc-2026-12-28.json",
    "file": "zero-usdc-2026-12-28.json",
    "starting": [
      {
        "asset": {
          "type": "credit_alphanum4",
          "code": "EURC",
          "issuer": "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO"
        },
        "balance": "0.0050000"
      },
      {
        "asset": {
          "type": "credit_alphanum4",
          "code": "USDC",
          "issuer": "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
        },
        "balance": "0.0000000"
      },
      {
        "asset": {
          "type": "native",
          "code": "XLM"
        },
        "balance": "9999.8194187"
      }
    ],
    "spent": [
      {
        "asset": {
          "type": "credit_alphanum4",
          "code": "EURC",
          "issuer": "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO"
        },
        "amount": "0.0050000",
        "maximum": "0.0050000",
        "delivered": "0.2885925",
        "claims": [
          {
            "venue": "pool",
            "source": {
              "type": "credit_alphanum4",
              "code": "EURC",
              "issuer": "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO"
            },
            "destination": {
              "type": "credit_alphanum4",
              "code": "USDC",
              "issuer": "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
            },
            "sourceAmount": "0.0050000",
            "destinationAmount": "0.2885925",
            "poolId": "9ef4c440a71739db7d79f13b1be9815e6ac9be6cd94f1ef93e7917c60d916b7f"
          }
        ],
        "path": []
      },
      {
        "asset": {
          "type": "native",
          "code": "XLM"
        },
        "amount": "0.4424188",
        "maximum": "0.4424188",
        "delivered": "0.7114075",
        "claims": [
          {
            "venue": "pool",
            "source": {
              "type": "native",
              "code": "XLM"
            },
            "destination": {
              "type": "credit_alphanum4",
              "code": "USDC",
              "issuer": "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
            },
            "sourceAmount": "0.4424188",
            "destinationAmount": "0.7114075",
            "poolId": "4cd1f6defba237eecbc5fefe259f89ebc4b5edd49116beb5536c4034fc48d63f"
          }
        ],
        "path": []
      }
    ],
    "operationCount": 2,
    "feeStroops": "300",
    "feePayer": "GCJURHTDAZXGUEWRMC674LUHH5O4H4BYD66AHGEIAOTHS2KGTGKKKU3T",
    "liquidity": "Existing public liquidity; ultimate provider ownership unknown. No new liquidity seeded for the recorded test.",
    "chain": {
      "closedAt": "2026-12-28T06:01:26Z",
      "feeStroops": "300",
      "feePayer": "GCJURHTDAZXGUEWRMC674LUHH5O4H4BYD66AHGEIAOTHS2KGTGKKKU3T",
      "sources": [
        {
          "asset": {
            "type": "credit_alphanum4",
            "code": "EURC",
            "issuer": "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO"
          },
          "amount": "0.0050000",
          "out": "0.2885925"
        },
        {
          "asset": {
            "type": "native",
            "code": "XLM"
          },
          "amount": "0.4424188",
          "out": "0.7114075"
        }
      ],
      "operationTypes": [
        "path_payment_strict_receive",
        "path_payment_strict_receive"
      ],
      "checkedAt": "2026-12-29T19:16:47.425Z"
    }
  },
  {
    "title": "Two sources, exact XLM settlement",
    "scope": "ISOLATED SANDBOX API TEST",
    "sources": "USDC + EURC",
    "amount": "1.2000000",
    "settlement": {
      "type": "native",
      "code": "XLM"
    },
    "hash": "045bf91bc47dd28e856084077abef00e840316b1132276afd3bc1b398274f451",
    "ledger": 6486671,
    "at": "2026-12-28T11:23:36Z",
    "buyer": "GAVRRP2D4O7AUIOT7RBBELGK74MSHR4V32PWADO3PQQMTYQS2IRC6COR",
    "merchant": "GBJEMEU2FECRFBEDAF7EENJMADQKD2DKNEPT6VC7YE5PIOUUG6BMHDVJ",
    "before": "9999.9999900",
    "after": "10001.1999900",
    "delivery": {
      "filename": "alio-checkout-field-guide.txt",
      "digest": "813d88c6cfd0dc4d631ed205b25048725192ba942d06d735a76b413d093eabad"
    },
    "evidence": "https://github.com/Jesugbolahanmi/alio/blob/9474691b234ff32c4bd32d1e778959c75cbf6499/evidence/live-multiasset/shared-pool-xlm-sandbox-2026-12-28.json",
    "file": "shared-pool-xlm-sandbox-2026-12-28.json",
    "starting": {
      "buyerUSDC": "1.0000000",
      "buyerXLM": "0.0000000",
      "buyerEURC": "0.0006761",
      "merchantXLM": "9999.9999900"
    },
    "spent": [
      {
        "asset": {
          "type": "credit_alphanum4",
          "code": "USDC",
          "issuer": "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
        },
        "amount": "0.9654590",
        "maximum": "0.9654597",
        "delivered": "0.6000000",
        "claims": [
          {
            "venue": "pool",
            "source": {
              "type": "credit_alphanum4",
              "code": "USDC",
              "issuer": "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
            },
            "destination": {
              "type": "native",
              "code": "XLM"
            },
            "sourceAmount": "0.9654590",
            "destinationAmount": "0.6000000",
            "poolId": "4cd1f6defba237eecbc5fefe259f89ebc4b5edd49116beb5536c4034fc48d63f"
          }
        ],
        "path": []
      },
      {
        "asset": {
          "type": "credit_alphanum4",
          "code": "EURC",
          "issuer": "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO"
        },
        "amount": "0.0006495",
        "maximum": "0.0006495",
        "delivered": "0.6000000",
        "claims": [
          {
            "venue": "pool",
            "source": {
              "type": "credit_alphanum4",
              "code": "EURC",
              "issuer": "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO"
            },
            "destination": {
              "type": "credit_alphanum4",
              "code": "USDC",
              "issuer": "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
            },
            "sourceAmount": "0.0006495",
            "destinationAmount": "0.9654590",
            "poolId": "9ef4c440a71739db7d79f13b1be9815e6ac9be6cd94f1ef93e7917c60d916b7f"
          },
          {
            "venue": "pool",
            "source": {
              "type": "credit_alphanum4",
              "code": "USDC",
              "issuer": "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
            },
            "destination": {
              "type": "native",
              "code": "XLM"
            },
            "sourceAmount": "0.9654590",
            "destinationAmount": "0.6000000",
            "poolId": "4cd1f6defba237eecbc5fefe259f89ebc4b5edd49116beb5536c4034fc48d63f"
          }
        ],
        "path": [
          {
            "type": "credit_alphanum4",
            "code": "USDC",
            "issuer": "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
          }
        ]
      }
    ],
    "operationCount": 2,
    "feeStroops": "300",
    "feePayer": "GAWT4XQR62ECPYU7MOMV43HX2VFQLCMHKFMITJA227R6YPYH74SI35ZM",
    "liquidity": "Existing public liquidity; ultimate provider ownership unknown. No new liquidity seeded for the recorded test.",
    "chain": {
      "closedAt": "2026-12-28T11:23:36Z",
      "feeStroops": "300",
      "feePayer": "GAWT4XQR62ECPYU7MOMV43HX2VFQLCMHKFMITJA227R6YPYH74SI35ZM",
      "sources": [
        {
          "asset": {
            "type": "credit_alphanum4",
            "code": "USDC",
            "issuer": "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
          },
          "amount": "0.9654590",
          "out": "0.6000000"
        },
        {
          "asset": {
            "type": "credit_alphanum4",
            "code": "EURC",
            "issuer": "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO"
          },
          "amount": "0.0006495",
          "out": "0.6000000"
        }
      ],
      "operationTypes": [
        "path_payment_strict_receive",
        "path_payment_strict_receive"
      ],
      "checkedAt": "2026-12-29T19:16:47.425Z"
    }
  },
  {
    "title": "Repeat hosted zero-USDC settlement",
    "scope": "HOSTED API TEST",
    "sources": "EURC + XLM",
    "amount": "1.0000000",
    "settlement": {
      "type": "credit_alphanum4",
      "code": "USDC",
      "issuer": "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
    },
    "hash": "3f68a9ea5cf2faf86613eb35391707d06fe57b06d4d7b301eef06d7105200eaf",
    "ledger": 6486164,
    "at": "2026-12-28T10:41:21Z",
    "buyer": "GANOODWNHNA2BSPZTIFNCXQM2BYCUOKFD7K7DXN7NMEZD5NBFLR3HVXL",
    "merchant": "GBRQ2ZOO454PO54ZCADVQM4BQYZ5NHUCMCOG57O7MHXVAAAHNIG24Z5K",
    "before": "49.0000000",
    "after": "50.0000000",
    "delivery": {
      "filename": "alio-checkout-field-guide.txt",
      "digest": "ee891627411fa804882c4c8e3ec61bdcf81e4c89ccdf3df7aec5e3c06ebdceb4"
    },
    "file": "repeat-usdc-2026-12-28.json",
    "starting": [
      {
        "asset": {
          "type": "credit_alphanum4",
          "code": "EURC",
          "issuer": "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO"
        },
        "balance": "0.0050000"
      },
      {
        "asset": {
          "type": "credit_alphanum4",
          "code": "USDC",
          "issuer": "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
        },
        "balance": "0.0000000"
      },
      {
        "asset": {
          "type": "native",
          "code": "XLM"
        },
        "balance": "9999.4496135"
      }
    ],
    "operationCount": 2,
    "spent": [],
    "evidence": "https://github.com/Jesugbolahanmi/alio/blob/9474691b234ff32c4bd32d1e778959c75cbf6499/evidence/live-multiasset/repeat-usdc-2026-12-28.json",
    "liquidity": "Existing public liquidity recorded; provider ownership unknown. Controlled account/sponsorship is not automatic onboarding.",
    "chain": {
      "closedAt": "2026-12-28T10:41:21Z",
      "feeStroops": "300",
      "feePayer": "GCJURHTDAZXGUEWRMC674LUHH5O4H4BYD66AHGEIAOTHS2KGTGKKKU3T",
      "sources": [
        {
          "asset": {
            "type": "credit_alphanum4",
            "code": "EURC",
            "issuer": "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO"
          },
          "amount": "0.0050000",
          "out": "0.8757368"
        },
        {
          "asset": {
            "type": "native",
            "code": "XLM"
          },
          "amount": "0.0776282",
          "out": "0.1242632"
        }
      ],
      "operationTypes": [
        "path_payment_strict_receive",
        "path_payment_strict_receive"
      ],
      "checkedAt": "2026-12-29T19:16:47.425Z"
    }
  },
  {
    "title": "Exact EURC merchant settlement",
    "scope": "LOCAL MERCHANT API TEST",
    "sources": "EURC + XLM",
    "amount": "0.0050000",
    "settlement": {
      "type": "credit_alphanum4",
      "code": "EURC",
      "issuer": "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO"
    },
    "hash": "9026fe2f3588af984b0d4a52c654e18ee8a6e5298a430707df0f2fb15eccc7dc",
    "ledger": 6484736,
    "at": "2026-12-28T08:42:21Z",
    "buyer": "GDB55SOXRHEIPRKQAOX3AWFIVD2T4X64KYQ7RFKF5W4MX35Y4LN3232N",
    "merchant": "GAJM6UZRPYKYRSCHMKFYRQJQDHAYMO6Q6R5BVQVTFEEBUEJRL6KCNZIG",
    "before": "0.0000000",
    "after": "0.0050000",
    "delivery": {
      "filename": "Merchant fulfilment acknowledgement",
      "digest": null
    },
    "file": "non-usdc-2026-12-28.json",
    "starting": [
      {
        "asset_type": "credit_alphanum4",
        "asset_code": "EURC",
        "asset_issuer": "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO",
        "balance": "0.0095272"
      },
      {
        "asset_type": "credit_alphanum4",
        "asset_code": "USDC",
        "asset_issuer": "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
        "balance": "0.0000000"
      },
      {
        "asset_type": "native",
        "balance": "9999.8177615"
      }
    ],
    "operationCount": 2,
    "spent": [
      {
        "asset": {
          "type": "credit_alphanum4",
          "code": "EURC",
          "issuer": "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO"
        },
        "amount": "0.0010000",
        "maximum": "0.0010000",
        "delivered": "0.0010000"
      },
      {
        "asset": {
          "type": "native",
          "code": "XLM"
        },
        "amount": "0.0531834",
        "maximum": "0.0534494",
        "delivered": "0.0040000",
        "claims": [
          {
            "venue": "pool",
            "source": {
              "type": "native",
              "code": "XLM"
            },
            "destination": {
              "type": "credit_alphanum4",
              "code": "USDC",
              "issuer": "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
            },
            "sourceAmount": "0.0531834",
            "destinationAmount": "0.0852462",
            "poolId": "4cd1f6defba237eecbc5fefe259f89ebc4b5edd49116beb5536c4034fc48d63f"
          },
          {
            "venue": "pool",
            "source": {
              "type": "credit_alphanum4",
              "code": "USDC",
              "issuer": "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
            },
            "destination": {
              "type": "credit_alphanum4",
              "code": "EURC",
              "issuer": "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO"
            },
            "sourceAmount": "0.0852462",
            "destinationAmount": "0.0040000",
            "poolId": "9ef4c440a71739db7d79f13b1be9815e6ac9be6cd94f1ef93e7917c60d916b7f"
          }
        ],
        "path": [
          {
            "type": "credit_alphanum4",
            "code": "USDC",
            "issuer": "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
          }
        ]
      }
    ],
    "feeStroops": "300",
    "feePayer": "GB4RSCJRMMOFTJUHVMN66X3CUPBFAMJN37XPWIRKYU3V4UGLOWWZVN4X",
    "evidence": "https://github.com/Jesugbolahanmi/alio/blob/9474691b234ff32c4bd32d1e778959c75cbf6499/evidence/live-multiasset/non-usdc-2026-12-28.json",
    "liquidity": "Existing public liquidity recorded; provider ownership unknown. Controlled account/sponsorship is not automatic onboarding.",
    "chain": {
      "closedAt": "2026-12-28T08:42:21Z",
      "feeStroops": "300",
      "feePayer": "GB4RSCJRMMOFTJUHVMN66X3CUPBFAMJN37XPWIRKYU3V4UGLOWWZVN4X",
      "sources": [
        {
          "asset": {
            "type": "credit_alphanum4",
            "code": "EURC",
            "issuer": "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO"
          },
          "amount": "0.0010000",
          "out": "0.0010000"
        },
        {
          "asset": {
            "type": "native",
            "code": "XLM"
          },
          "amount": "0.0531834",
          "out": "0.0040000"
        }
      ],
      "operationTypes": [
        "payment",
        "path_payment_strict_receive"
      ],
      "checkedAt": "2026-12-29T19:16:47.425Z"
    }
  },
  {
    "title": "Sponsored payment, zero initial XLM",
    "scope": "CONTROLLED LOCAL CANDIDATE",
    "sources": "EURC (one source)",
    "amount": "0.0600000",
    "settlement": {
      "type": "native",
      "code": "XLM"
    },
    "hash": "321e3e041a92329d87760565386bce0f5adebf45569bb2a482c87831808d94a0",
    "ledger": 6486345,
    "at": "2026-12-28T10:56:26Z",
    "buyer": "GBABG4MUVTACORREY77WWM6AGTOMIDO6BT7JOVVX54K7PIYCJDXYMSTB",
    "merchant": "GD3UYTO6QJAOQ5XIF27YYNSKOSWIHUQOO5I4CGDCO4HXF32DSXYAAZMI",
    "before": "9999.9999900",
    "after": "10000.0599900",
    "delivery": {
      "filename": "alio-checkout-field-guide.txt",
      "digest": "8b0a62578706d92dd7e3a6ee4868cd07bda845a45739219396a0130d3515a65a"
    },
    "file": "zero-native-xlm-candidate-2026-12-28.json",
    "starting": {
      "buyerUSDC": "0.0000000",
      "buyerXLM": "0.0000000",
      "buyerEURC": "0.0050000",
      "merchantXLM": "9999.9999900"
    },
    "operationCount": 1,
    "spent": [],
    "evidence": "https://github.com/Jesugbolahanmi/alio/blob/9474691b234ff32c4bd32d1e778959c75cbf6499/evidence/live-multiasset/zero-native-xlm-candidate-2026-12-28.json",
    "liquidity": "Existing public liquidity recorded; provider ownership unknown. Controlled account/sponsorship is not automatic onboarding.",
    "chain": {
      "closedAt": "2026-12-28T10:56:26Z",
      "feeStroops": "200",
      "feePayer": "GAN4XL7GBWGZGEMENFT7JEGVRXK5Q3244VAO7RYYMFMW2NAX3CLLHMYR",
      "sources": [
        {
          "asset": {
            "type": "credit_alphanum4",
            "code": "EURC",
            "issuer": "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO"
          },
          "amount": "0.0000405",
          "out": "0.0600000"
        }
      ],
      "operationTypes": [
        "path_payment_strict_receive"
      ],
      "checkedAt": "2026-12-29T19:16:47.425Z"
    }
  }
]);
