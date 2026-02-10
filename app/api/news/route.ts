import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"

export async function GET() {
  // Financial news data
  const news = [
    {
      id: 1,
      title: "台積電法說會釋出正面展望，AI 需求持續強勁帶動營收成長",
      source: "經濟日報",
      time: "2 小時前",
      category: "台股",
      summary:
        "台積電最新法說會指出，受惠於 AI 與 HPC 需求，第四季營收展望優於預期，先進製程產能持續滿載。",
    },
    {
      id: 2,
      title: "Fed 維持利率不變，暗示今年可能再降息一碼",
      source: "Bloomberg",
      time: "3 小時前",
      category: "美股",
      summary:
        "美國聯準會宣布維持基準利率不變，鮑威爾表示將密切關注通膨數據，市場預期年底前仍有降息空間。",
    },
    {
      id: 3,
      title: "Bitcoin 突破 105,000 美元大關，創歷史新高",
      source: "CoinDesk",
      time: "1 小時前",
      category: "加密貨幣",
      summary:
        "比特幣今日突破十萬五千美元心理關卡，機構投資人持續加碼，市場情緒偏向樂觀。",
    },
    {
      id: 4,
      title: "NVIDIA 發布新一代 GPU 架構，股價盤後大漲 8%",
      source: "Reuters",
      time: "4 小時前",
      category: "美股",
      summary:
        "NVIDIA 於 GTC 大會發表全新 GPU 架構，AI 推理效能提升 40%，市場反應熱烈。",
    },
    {
      id: 5,
      title: "日圓持續走弱，USD/JPY 突破 155 關口",
      source: "Financial Times",
      time: "5 小時前",
      category: "外匯",
      summary:
        "日本央行維持寬鬆貨幣政策，日圓兌美元匯率跌破 155，日本政府暗示可能進行匯率干預。",
    },
    {
      id: 6,
      title: "鴻海集團宣布擴大 AI 伺服器產能，目標營收成長 30%",
      source: "工商時報",
      time: "6 小時前",
      category: "台股",
      summary:
        "鴻海集團宣布大幅擴張 AI 伺服器生產線，預計明年 AI 相關營收佔比將超過 40%。",
    },
    {
      id: 7,
      title: "Ethereum ETF 資金持續淨流入，推動 ETH 價格站穩 4,000 美元",
      source: "The Block",
      time: "7 小時前",
      category: "加密貨幣",
      summary:
        "以太坊現貨 ETF 連續第三週實現淨流入，機構投資者持續佈局，ETH 價格表現強勁。",
    },
    {
      id: 8,
      title: "台幣匯率升破 30 元關卡，央行密切關注資金流向",
      source: "中央社",
      time: "8 小時前",
      category: "外匯",
      summary:
        "外資大量匯入推動新台幣走強，央行表示將適時進場調節，維持匯市穩定。",
    },
  ]

  return NextResponse.json({ news })
}
