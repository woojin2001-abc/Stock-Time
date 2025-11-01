# Stock Time

주식 투자자를 위한 통합 대시보드 웹 애플리케이션입니다. 나스닥 중심의 주식 차트 분석, 경제 뉴스, 일정 관리, 포트폴리오 추적 기능을 제공합니다.

## 개요

**Stock Time**은 백엔드 서버 없이 브라우저에서 동작하는 Single Page Application(SPA)입니다. `localStorage`를 활용해 모든 데이터를 로컬에 저장하며, TradingView API와 Yahoo Finance API를 통해 실시간 주식 정보를 제공합니다.

주요 특징:
- **로컬 중심 데이터 저장**: `localStorage`를 활용한 데이터 영구 저장
- **실시간 차트 분석**: TradingView 위젯 통합
- **나스닥 중심 뉴스**: 미국 증시 전문 경제 뉴스 링크 모음
- **일정 관리**: 주식 관련 할 일 및 알림 관리

## 주요 기능

### 1. 차트 분석
- **개별 주식 차트**: TradingView 차트로 나스닥/NYSE 종목 분석
- **기본 대형주 목록**: AAPL, MSFT, NVDA, GOOGL, AMZN, META, TSLA 등
- **검색 기록**: 최근 검색한 종목 저장 및 빠른 접근
- **자동완성**: 종목명 자동완성 기능

### 2. 포트폴리오 관리
- 종목별 보유 수량, 매수가, 현재가 입력
- 실시간 손익 및 수익률 계산
- 포트폴리오 총합계 표시

### 3. 마켓 캘린더
- **주요 경제 지표 링크**: 
  - FOMC 회의록, CPI, PCE, GDP
  - 고용보고서, ISM PMI, 소매판매
  - 실적 캘린더, 국채수익률, 금리 선물 확률

### 4. 경제 뉴스
- **신뢰성 높은 뉴스 소스 링크**:
  - Nasdaq 공식 뉴스룸
  - Bloomberg Markets
  - CNBC Markets
  - Yahoo Finance
  - Reuters Markets
  - WSJ Markets
  - MarketWatch

### 5. 일정 관리 (알림)
- **일정 추가/수정/삭제**
  - 제목, 내용, 날짜, 알림 시간, 우선순위 설정
  - 우선순위: 높음(빨강), 보통(노랑), 낮음(초록)
  
- **검색 및 필터**
  - 제목/내용 검색
  - 기간 검색 (시작일 ~ 종료일)
  - 날짜/우선순위 정렬

- **알림 기능**
  - 설정한 알림 시간에 화면 오른쪽 하단 팝업 알림
  - 제목, 내용, 우선순위, 날짜/시간 표시
  - 확인 버튼 클릭 시 알림 닫기

### 6. 테마 커스터마이징
- **Dark 모드** (기본값)
- **White 모드**
- **커스텀 모드**: 배경, 카드, 텍스트, 포인트 색상 자유 설정

## 기술 스택

### Frontend
- **HTML5**: 시맨틱 마크업, 접근성(ARIA) 지원
- **CSS3**: 
  - Flexbox/Grid 레이아웃
  - CSS 변수 (Custom Properties)를 통한 테마 관리
  - 반응형 디자인 (모바일 대응)
  
- **JavaScript (ES6+)**: 
  - DOM 조작
  - 비동기 처리 (async/await)
  - 이벤트 리스너 관리

### 데이터 저장
- **localStorage**: 
  - 일정 데이터 (`tasks.v1`)
  - 포트폴리오 데이터 (`portfolioItems.v1`)
  - 검색 기록 (`searchHistory.valid.v1`, `searchHistory.input.v1`)
  - 테마 설정 (`theme.mode`, `theme.custom`)

### 외부 API
- **TradingView**: 실시간 주식 차트 위젯
- **Yahoo Finance**: 
  - 실시간 주가 조회 (`query1.finance.yahoo.com`)
  - 종목 검색 (`query2.finance.yahoo.com`)

## 실행 방법

### 1. 기본 실행
```bash
# 브라우저에서 index.html 파일을 직접 열기
# Windows: index.html 더블클릭
# Mac: Safari/Chrome에서 파일 열기
# 또는 VS Code Live Server 등의 로컬 서버 사용
```

### 2. 권장 브라우저
- **Chrome** (권장)
- **Firefox**
- **Safari**
- **Edge**

### 3. 알림 기능 사용 시
- 브라우저가 알림 권한을 요청할 수 있습니다. **허용**을 선택하세요.
- 브라우저 탭이 열려 있어야 알림이 동작합니다.

### 4. 데이터 백업
- `localStorage` 데이터는 브라우저 쿠키/캐시 삭제 시 함께 삭제될 수 있습니다.
- 중요한 데이터는 주기적으로 브라우저 개발자 도구(F12) → Application → Local Storage에서 수동 백업하세요.

## 주의 사항

1. **localStorage 용량 제한**: 약 5MB (데이터가 많으면 수동 삭제 필요)
2. **브라우저 종료 시 알림**: 브라우저가 닫히면 알림이 작동하지 않습니다.
3. **인터넷 연결 필요**: 실시간 차트 및 주가 데이터는 인터넷 연결이 필요합니다.
4. **데이터 영구 보존**: `localStorage`는 브라우저 설정에 따라 삭제될 수 있으니 주의하세요.

## 개발 환경

- **에디터**: VS Code, Cursor 등
- **로컬 서버**: Live Server 확장 프로그램 (선택사항)
- **브라우저**: Chrome DevTools 사용 권장

## 파일 구조

```
cursor/
├── index.html      # 메인 HTML 파일
├── styles.css      # 스타일시트
├── app.js          # JavaScript 로직
├── prd.md          # 프로젝트 요구사항 문서
└── README.md       # 프로젝트 설명서
```

## 라이선스

이 프로젝트는 개인 사용을 위한 샘플 프로젝트입니다.

## 참고 자료

- [TradingView Documentation](https://www.tradingview.com/widget-docs/)
- [Yahoo Finance API](https://www.yahoofinanceapi.com/)
- [MDN localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)


