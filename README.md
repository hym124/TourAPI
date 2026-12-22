# 어디갈까? 국내여행 룰렛 & 방문 기록장

## 1. 프로젝트 소개
공공데이터포털의 **한국관광공사 국문 관광정보 서비스(TourAPI)**를 활용해 국내 관광지를 탐색하고, 방문 기록 관리와 랜덤 추천을 제공하는 웹 애플리케이션입니다. 외부 프레임워크·라이브러리 및 DB 없이 순수 HTML, CSS, Vanilla JavaScript와 브라우저 `localStorage`만으로 구현했습니다.

- **배포 링크**: `https://본인아이디.github.io/저장소명/`
- **핵심 및 자율 구현 기능**:
  - 지역(시/도)·관광지 유형·정렬 기준 필터링 및 키워드 검색 (`areaBasedList2`, `searchKeyword2`)
  - 관광지 상세 정보 모달(`detailCommon2`) 및 카카오맵 길찾기·네이버지도 검색 링크 연결
  - `localStorage` 기반 가볼 곳 담기, 방문 완료 체크(방문 날짜 자동 기록), 한 줄 메모, 방문 달성률 시각화
  - 감속 애니메이션 기반 랜덤 룰렛 추천 (현재 검색 결과 / 내 여행 기록장 선택 및 방문 완료 장소 제외 연동)
  - 다크모드 전환 및 반응형 레이아웃

## 2. 기술 스택
- **Frontend**: HTML5, CSS3, Vanilla JavaScript (ES6+)
- **Web APIs**: Fetch API, LocalStorage API, DOMParser
- **Open API**: 공공데이터포털 한국관광공사_국문 관광정보 서비스 (TourAPI `KorService2`)
- **Deploy**: GitHub Pages

## 3. 설치 및 실행 방법
1. 저장소를 클론합니다.
   ```bash
   git clone [https://github.com/본인아이디/저장소명.git](https://github.com/본인아이디/저장소명.git)
