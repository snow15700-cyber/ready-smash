/* 28-lastride-script.js — ❄️ 마지막 퇴근길 대본 데이터 (docs/dev/commute/lastride-script.md 원문 기준)
   사용자가 글만 고치기 쉽게 모든 문자·통화·라디오·속마음·선택지·엔딩 자막을 한 파일에 모음. */
(function () {
    window.LR_SCRIPT = {
        startCard: {
            title: '마지막 퇴근길',
            subtitle: '내일이 오지 않는 저녁, 그에게 가는 길.',
            earphone: '🎧 이어폰을 끼면 더 좋아요',
            meta: '약 11분 · 중간에 멈추지 않아요',
            startBtn: '출발하기'
        },

        /* 폰에 남아 있는 예전 대화: [날짜, 시각, he|me, 글, (단톡 이름)] */
        oldChat: {
            '3팀 (12)': [['어제', '18:20', 'he', '주간 보고 올렸습니다', '박대리'], ['어제', '18:31', 'he', '확인했어요. 내일 봅시다', '김부장'], ['어제', '18:32', 'me', '넵 내일 뵙겠습니다']],
            '♥': [['어제', '22:47', 'he', '내일 춥대. 목도리 하고 나가'], ['어제', '22:48', 'me', '응 ㅎㅎ 너도'], ['어제', '22:49', 'he', '퇴근하고 라면 먹을래?'], ['어제', '22:49', 'me', '좋아. 계란 두 개']],
            '엄마': [['지난주', '19:12', 'he', '김치 보냈다. 받으면 냉장고에 바로 넣어^^'], ['지난주', '20:40', 'me', '응 잘 받았어!'], ['지난주', '20:41', 'he', '주말에 밥 먹으러 올래?'], ['지난주', '23:05', 'me', '이번 주는 바빠서. 다음에 갈게']]
        },

        // 📢 긴급재난문자 (12/22 사용자가 준 글을 폰 창에 맞게 줄임)
        alerts: {
            cold: { by: '행정안전부', level: '위급재난', text: '전 지역 극저온 경보 발령. 체감온도 -40℃ 이하, 야외 노출 시 수 분 내 동사 위험.\n즉시 실내로 대피하고 문·창문 틈새를 막으시기 바랍니다.' },
            state: { by: '중앙재난안전대책본부', level: '위급재난', text: '국가재난사태 선포. 난방이 안 되는 가구는 가까운 지하철역·공공건물 대피소로 이동 바랍니다.\n도로는 결빙 및 고립 차량으로 통제됨.\n[119·112 신고 폭주, 연결 지연]' },
            dark: { by: '행정안전부 · 한국전력', level: '위급재난', text: '전력 과부하 및 송전선 파손으로 대규모 정전 발생. 복구 시점 미정.\n방한복·침낭을 착용하고 가족과 한 공간에 모여 계시기 바랍니다.\n실내 숯·가스난로 사용 금지(일산화탄소 중독).' }
        },

        // 어제(맨 앞 45초): 아무 일 없던 저녁. '다 왔어 / 문 열어 놨어 / 내일 봐'는 뒤에서 다른 뜻으로 돌아올 말
        yesterday: {
            card: '어제', today: '오늘',
            before: [['12:31', 'he', '점심 뭐 먹었어'], ['12:33', 'me', '제육. 너는?'], ['12:33', 'he', '나도 제육']],
            texts: [
                { at: 0.13, kind: 'msg', who: '♥', text: '나 오늘 양말 짝짝이로 신고 출근했다. 지금 알았어' },
                { at: 0.38, kind: 'msg', who: '♥', text: '룸미러에 장갑 아직 걸려 있지?' },
                { at: 0.56, kind: 'msg', who: '♥', text: '한 짝씩 바꿔 끼자며 네가 산 거잖아. 한 번을 안 끼네' }
            ],
            arrive: '다 왔어', open: '문 열어 놨어', door: '문을 연다', hello: '왔어?',
            bye: [['나', '갈게. 내일 봐.'], ['그', '응. 내일 봐.']]
        },

        prologue: {
            time: '17:52',
            news: [
                '기상청 긴급 발표 — 오늘 밤 자정 전후 기온 급강하',
                '"현재로서는 피할 수 있는 지역이 없다는 것이 전문가들의 공통된 의견입니다."',
                '"시민 여러분께서는 가족과 함께 계시기 바랍니다."'
            ],
            chatTitle: '3팀 (12)',
            chatEvents: [
                { type: 'msg', id: 'kim1', who: '김부장', text: '내일 9시까지 다들 출근하세요', delay: 1200 },
                { type: 'delete', id: 'kim1', text: '김부장님이 메시지를 삭제했습니다.', delay: 3000 },
                { type: 'typing', who: '김부장', dur: 4000 },
                { type: 'msg', who: '김부장', text: '다들 일찍 들어가요.', delay: 900 },
                { type: 'msg', who: '김부장', text: '그동안 고마웠어요.', delay: 1200 },
                { type: 'msg', who: '박대리', text: '부장님도요.', delay: 1000 }
            ],
            bfMsg: { who: '♥', text: '퇴근했어?' },
            meAuto: '이제 나가',
            titleCard: {
                title: '마지막 퇴근길',
                sub: '내일이 오지 않는 저녁, 그에게 가는 길.'
            }
        },

        stages: {
            1: {
                name: '시내',
                baseMin: 18 * 60 + 10,
                driveMin: 10,
                dur: 50,
                events: [
                    { at: 0.06, kind: 'radio', text: '…시내 주요 도로가 매우 혼잡합니다. 무리하게 끼어들지 마시고…' },
                    { at: 0.24, kind: 'msg', who: '♥', text: '나 집이야' },
                    { at: 0.44, kind: 'radio', text: '…정부는 오후 6시부로 모든 업무와 수업을 중단하라고…' },
                    { at: 0.60, kind: 'msg', who: '♥', text: '뉴스 봤지' },
                    { at: 0.80, kind: 'msg', who: '♥', text: '길 막히면 천천히 와. 나 어디 안 가' }
                ],
                choice: {
                    id: 'choice1',
                    who: '♥',
                    prompt: '뉴스 봤지',
                    options: [
                        {
                            id: 'normal',
                            label: '응. 지금 갈게.',
                            honest: 0,
                            hesitate: 0,
                            replies: [
                                { type: 'msg', who: '♥', text: '응 기다릴게', delay: 900 }
                            ]
                        },
                        {
                            id: 'honest',
                            label: '봤어… 무서워',
                            honest: 1,
                            hesitate: 2000,
                            replies: [
                                { type: 'typing', who: '♥', dur: 5000 },
                                { type: 'msg', who: '♥', text: '괜찮아', delay: 900 },
                                { type: 'msg', who: '♥', text: '아니 괜찮을 거야', delay: 1100 },
                                { type: 'msg', who: '♥', text: '일단 와. 와서 얘기하자', delay: 1100 }
                            ]
                        },
                        {
                            id: 'pretend',
                            label: '또 과장이겠지 ㅋㅋ 작년에도 그랬잖아',
                            honest: 0,
                            hesitate: 0,
                            replies: [
                                { type: 'msg', who: '♥', text: '그치 ㅎㅎ', delay: 900 },
                                { type: 'msg', who: '♥', text: '그래도 따뜻하게 하고 와', delay: 1100 }
                            ]
                        }
                    ]
                }
            },

            2: {
                name: '외곽',
                baseMin: 19 * 60 + 40,
                driveMin: 10,
                dur: 50,
                events: [
                    { at: 0.08, kind: 'radio', text: '…일부 구간에 차량이 멈춰 서 있습니다. 차를 두고 이동하는 시민들이…' },
                    { at: 0.24, kind: 'msg', who: '♥', text: '라면 물 올려놓을까' },
                    { at: 0.42, kind: 'msg', who: '♥', text: '아 근데 너 오려면 아직 멀었지' },
                    { at: 0.58, kind: 'msg', who: '♥', text: '물 다 졸겠다 ㅎㅎ' },
                    { at: 0.74, kind: 'missed', who: '엄마', text: '부재중 전화' },
                    { at: 0.88, kind: 'missed', who: '엄마', text: '부재중 전화' }
                ],
                choice: {
                    id: 'choice2',
                    who: '엄마',
                    prompt: '부재중 전화 2통',
                    options: [
                        { id: 'call', label: '전화하기', mom: 'call', unlockParents: true },
                        {
                            id: 'text',
                            label: '"나중에 전화할게" 문자',
                            mom: 'text',
                            sendText: '나중에 전화할게',
                            replies: [
                                { type: 'msg', who: '엄마', text: '그래^^ 조심히 다녀', delay: 1000 },
                                { type: 'msg', who: '엄마', text: '사랑해', delay: 900 }
                            ]
                        },
                        { id: 'ignore', label: '그냥 두기', mom: 'ignore' }
                    ],
                    momCall: {
                        who: '엄마',
                        lines: [
                            { who: '엄마', text: '어, 딸.', delay: 1000 },
                            { who: '나', text: '응 엄마. 전화했었어?', delay: 1100 },
                            { who: '엄마', text: '그냥… 밥은 먹었니?', delay: 1300 },
                            { who: '나', text: '응. 먹었어.', delay: 900 },
                            { who: '생각', text: '안 먹었다.', delay: 1100 },
                            { who: '엄마', text: '…그래.', delay: 1100 },
                            { who: '침묵', text: '(2초 조용)', delay: 2000 },
                            { who: '아빠', text: '(멀리서) 운전 중이래? 천천히 가라 그래. 길 미끄럽다.', delay: 1600 },
                            { who: '엄마', text: '아빠가 천천히 가래.', delay: 1100 },
                            { who: '엄마', text: '춥게 다니지 말고. 목도리 했어?', delay: 1200 },
                            { who: '나', text: '했어.', delay: 800 },
                            { who: '엄마', text: '…혹시 올 거면, 문 열어 둘게.', delay: 1500 }
                        ],
                        lastWords: [
                            {
                                id: 'love',
                                label: '엄마, 사랑해.',
                                momLove: true,
                                replies: [
                                    { who: '엄마', text: '…알아. 엄마도.', delay: 1300 },
                                    { who: '엄마', text: '얼른 가 봐. 기다리겠다.', delay: 1200 }
                                ]
                            },
                            {
                                id: 'later',
                                label: '응, 끊을게. 또 전화할게.',
                                momLove: false,
                                replies: [
                                    { who: '엄마', text: '그래. 또 해.', delay: 1100 }
                                ]
                            }
                        ]
                    },
                    ignoreFollowUp: [
                        { who: '엄마', text: '바쁜가 보네. 괜찮아' },
                        { who: '엄마', text: '사랑해 우리 딸' }
                    ]
                }
            },

            3: {
                name: '강 다리',
                baseMin: 21 * 60 + 30,
                driveMin: 10,
                dur: 50,
                radioEvents: [
                    { at: 0.08, kind: 'radio', text: '…강 수면이 얼기 시작했다는 제보가… 지금 이 방송을 듣고 계신 분들…' },
                    { at: 0.30, kind: 'radio', text: '(지지직) …사랑하는 사람과… (지지직 — 끊김)', staticFx: true }
                ],
                routeEvents: {
                    home: [
                        { at: 0.44, kind: 'typingGhost', who: '♥', dur: 3000 },
                        { at: 0.58, kind: 'typingGhost', who: '♥', dur: 2000 },
                        { at: 0.72, kind: 'msg', who: '♥', text: '아니야 조심히 와' },
                        { at: 0.86, kind: 'msg', who: '♥', text: '근데 우리 내일 뭐 할까' }
                    ],
                    shelter: [
                        { at: 0.30, kind: 'msg', who: '♥', text: '거기 사람 엄청 많대' },
                        { at: 0.56, kind: 'msg', who: '♥', text: '나 거의 다 왔어' } // 지도 속 점은 멈춰 있음: 그는 괜찮은 척, 지도만 사실을 말함
                    ],
                    parents: [
                        { at: 0.46, kind: 'msg', who: '♥', text: '어머니한테 안부 전해 줘' },
                        { at: 0.64, kind: 'msg', who: '♥', text: '아 나 인사도 한 번 못 드렸네' }
                    ]
                },
                darkMsgs: [ // 정전 재난문자 바로 뒤(그의 집 길·본가 길)
                    { type: 'msg', who: '♥', text: '어 불 나갔다', delay: 900 },
                    { type: 'typing', who: '♥', dur: 2600 },
                    { type: 'msg', who: '♥', text: '초 찾았어. 걱정 마', delay: 1000 }
                ],
                shutter: {
                    title: '시청 지하 대피소',
                    sign: '수용 완료',
                    desc: '내려진 셔터, 눈에 젖은 종이. 닫힌 시각 = 내가 출발하고 5분 뒤',
                    still: '…지도 속 점이 안 움직인다.', // 다리에서 '거의 다 왔어' 다음
                    knock: '셔터를 두드린다',
                    inside: '더는 못 받아요. …미안합니다.',
                    thought: '{t}. 내가 출발하고 5분 뒤에 닫혔다.',
                    meText: '문 닫았어',
                    replies: [
                        { type: 'typing', who: '♥', dur: 4000 },
                        { type: 'msg', who: '♥', text: '괜찮아', delay: 900 },
                        { type: 'msg', who: '♥', text: '나 거의 다 왔어. 거기 있어', delay: 1300 },
                        { type: 'msg', who: '♥', text: '근데 우리 내일 뭐 할까', delay: 1500 }
                    ],
                    stuck: '지도 속 점은 {n}째 그대로다.',
                    go: '거기 있어. 내가 갈게',
                    goReplies: [
                        { type: 'typing', who: '♥', dur: 5000 },
                        { type: 'msg', who: '♥', text: '응', delay: 900 },
                        { type: 'msg', who: '♥', text: '기다릴게', delay: 1200 }
                    ]
                },
                choiceParents: { // 본가로 가는 길: '내일 뭐 할까' 대신
                    id: 'choice4p',
                    who: '♥',
                    prompt: '도착하면 뭐부터 먹을 거야?',
                    options: [
                        {
                            id: 'egg',
                            label: '엄마 계란말이',
                            honest: 0,
                            hesitate: 0,
                            replies: [
                                { type: 'msg', who: '♥', text: '네가 맨날 자랑하던 거 ㅎㅎ', delay: 1000 },
                                { type: 'msg', who: '♥', text: '내 몫까지 많이 먹어', delay: 1200 }
                            ]
                        },
                        {
                            id: 'you',
                            label: '너는? 저녁 먹었어?',
                            honest: 0,
                            hesitate: 0,
                            replies: [
                                { type: 'typing', who: '♥', dur: 3000 },
                                { type: 'msg', who: '♥', text: '응 라면 먹었어', delay: 1000 },
                                { type: 'msg', who: '♥', text: '계란 두 개 다 넣었어. 네 거까지', delay: 1300 }
                            ]
                        },
                        {
                            id: 'with',
                            label: '…같이 갔으면 좋았을걸',
                            honest: 1,
                            hesitate: 2000,
                            replies: [
                                { type: 'typing', who: '♥', dur: 5000 },
                                { type: 'msg', who: '♥', text: '나 괜찮아', delay: 1000 },
                                { type: 'msg', who: '♥', text: '너 거기 있는 게 제일 마음이 놓여', delay: 1300 }
                            ]
                        }
                    ]
                },
                choice: {
                    id: 'choice4',
                    who: '♥',
                    prompt: '근데 우리 내일 뭐 할까',
                    options: [
                        {
                            id: 'brunch',
                            label: '늦잠 자고 브런치 가자. 그 계란 맛있는 데',
                            honest: 0,
                            hesitate: 0,
                            replies: [
                                { type: 'msg', who: '♥', text: '거기 줄 한 시간인데 ㅎㅎ', delay: 1000 },
                                { type: 'msg', who: '♥', text: '그래 가자. 내가 줄 설게', delay: 1100 },
                                { type: 'msg', who: '♥', text: '내일', delay: 1100 }
                            ]
                        },
                        {
                            id: 'tomorrow',
                            label: '…내일이 있을까',
                            honest: 1,
                            hesitate: 2000,
                            repliesBase: [
                                { type: 'typing', who: '♥', dur: 6000 },
                                { type: 'msg', who: '♥', text: '몰라', delay: 1000 },
                                { type: 'msg', who: '♥', text: '솔직히 나도 모르겠어', delay: 1200 }
                            ],
                            repliesHonest2: [
                                { type: 'msg', who: '♥', text: '나 사실 아까부터 손이 계속 떨려', delay: 1300 },
                                { type: 'msg', who: '♥', text: '라면도 못 끓였어. 물만 계속 끓이고 있었어', delay: 1400 },
                                { type: 'msg', who: '♥', text: '보고 싶어', delay: 1100 }
                            ],
                            repliesHonest1: [
                                { type: 'msg', who: '♥', text: '그런 말 하지 마', delay: 1100 },
                                { type: 'msg', who: '♥', text: '…있었으면 좋겠다', delay: 1300 }
                            ]
                        },
                        {
                            id: 'together',
                            label: '아무것도 안 해도 돼. 같이만 있자',
                            honest: 1,
                            hesitate: 0,
                            replies: [
                                { type: 'msg', who: '♥', text: '응', delay: 900 },
                                { type: 'msg', who: '♥', text: '그게 제일 좋다', delay: 1100 }
                            ]
                        }
                    ]
                }
            },

            4: {
                name: '마지막 길',
                baseMin: 23 * 60 + 10,
                driveMin: 2,
                dur: 40,
                routeEvents: {
                    home: [
                        { at: 0.05, kind: 'msg', who: '♥', text: '온 동네가 깜깜해' },
                        { at: 0.15, kind: 'msg', who: '♥', text: '근데 눈은 엄청 예쁘다' },
                        { at: 0.26, kind: 'msg', who: '♥', text: '초 켜 놓을게. 멀리서도 보이게' }
                    ],
                    shelter: [
                        { at: 0.24, kind: 'msg', who: '♥', text: '사실 나 아까부터 차가 안 움직여' },
                        { at: 0.36, kind: 'msg', who: '♥', text: '너는?' }
                    ],
                    parents: [
                        { at: 0.05, kind: 'msg', who: '♥', text: '보여? 창밖에 눈' },
                        { at: 0.15, kind: 'msg', who: '♥', text: '도착하면 말해 줘' },
                        { at: 0.26, kind: 'msg', who: '엄마', text: '창가에 초 켜 놨다. 그거 보고 천천히 와' }
                    ]
                },
                lightThought: { home: '…보인다.', parents: '…우리 집이다.' }, // 캄캄한 길 끝에 불빛 하나가 처음 보일 때
                shelterBreakdown: {
                    warn: '경고등. 이 추위엔 차도 못 버틴다.',
                    thought1: '조금만 더. 조금만.',
                    thought2: '바퀴가 눈에 묻혔다. …움직이지 않는다.',
                    callFrom: '♥'
                }
            }
        },

        crossroad: {
            baseMin: 20 * 60 + 30,
            radio: '…시청 지하 대피소를 개방했습니다. 다만 수용 인원에 한계가 있어…',
            options: [
                {
                    id: 'shelter',
                    dir: '⬅',
                    label: '시청 대피소',
                    sub: '지하 대피소가 열렸다',
                    sendText: '시청에 대피소 열었대. 너도 그쪽으로 와',
                    replies: [
                        { type: 'typing', who: '♥', dur: 3000 },
                        { type: 'msg', who: '♥', text: '그래', delay: 900 },
                        { type: 'msg', who: '♥', text: '잘 생각했어', delay: 1000 },
                        { type: 'msg', who: '♥', text: '나도 지금 나갈게. 거기서 만나', delay: 1300 }
                    ]
                },
                {
                    id: 'home',
                    dir: '⬆',
                    label: '그의 집',
                    sub: '그가 기다리고 있다',
                    sendText: '가고 있어',
                    replies: [
                        { type: 'msg', who: '♥', text: '응', delay: 900 }
                    ]
                },
                {
                    id: 'parents',
                    dir: '➡',
                    label: '본가',
                    sub: '엄마가 문을 열어 둔다고 했다',
                    requireMomCall: true,
                    sendText: '나 엄마한테 갈게',
                    replies: [
                        { type: 'typingGhost', who: '♥', dur: 6000 },
                        { type: 'typing', who: '♥', dur: 4000 },
                        { type: 'msg', who: '♥', text: '잘했어', delay: 900 },
                        { type: 'msg', who: '♥', text: '진짜로. 잘했어', delay: 1100 },
                        { type: 'msg', who: '♥', text: '거기 있어', delay: 1100 }
                    ]
                }
            ]
        },

        store: {
            baseMin: 22 * 60 + 40,
            title: '초 켜진 편의점',
            desc: '문은 열려 있고 계산대엔 아무도 없다.',
            note: '필요한 거 가져가세요.\n다들 따뜻하게.',
            itemsDefault: [
                { id: 'hotpack', icon: '🔥', label: '핫팩', sub: '주머니가 따뜻해질 것 같다' },
                { id: 'choco', icon: '🍫', label: '그가 좋아하는 초콜릿', sub: '늘 이거만 찾았다' },
                { id: 'none', icon: '🚪', label: '그냥 간다', sub: '서둘러 차로 돌아갔다' }
            ],
            itemsParents: [
                { id: 'hotpack', icon: '🔥', label: '핫팩', sub: '주머니가 따뜻해질 것 같다' },
                { id: 'tangerine', icon: '🍊', label: '아빠가 좋아하는 귤', sub: '겨울마다 식탁에 있었다' },
                { id: 'none', icon: '🚪', label: '그냥 간다', sub: '서둘러 차로 돌아갔다' }
            ],
            shelterThought: '멈춘 차 안은 추울 텐데.', // 대피소 길: 그가 추울까 봐 들름
            thought: '계산대에 천 원짜리를 두고 나왔다.'
        },

        crashThoughts: [
            '괜찮아. 괜찮아.',
            '손이 떨린다.',
            '침착하자.',
            '천천히. 늦어도 돼.',
            '…아니, 늦으면 안 돼.'
        ],

        endings: {
            1: {
                num: '①',
                name: '같은 담요',
                tone: 'warm',
                cuts: [
                    {
                        black: true,
                        title: '도착',
                        desc: '검은 화면. 소리와 자막만',
                        lines: [
                            { who: '그', text: '…왔네.' },
                            { who: '나', text: '왔어. 멀리서도 보이더라.' },
                            { who: '그', text: '이리 와. 담요 하나밖에 없어.' }
                        ]
                    },
                    {
                        image: 'mittens',
                        title: '담요 안',
                        desc: '둘 앞으로 펼친 담요 한 장, 낮은 상 위에 말리는 빨강·파랑 장갑. 촛불 두 개뿐',
                        lines: [
                            { who: '그', text: '손 봐. 얼음이야.' },
                            { who: '지문', text: '주머니 속 핫팩이 그에게 건너간다.', ifItem: 'hotpack' },
                            { who: '그', text: '너 쓰라고 산 거 아니야?', ifItem: 'hotpack' },
                            { who: '나', text: '네 손이 더 차.', ifItem: 'hotpack' },
                            { who: '그', text: '…이거 내가 좋아하는 거.', ifItem: 'choco' },
                            { who: '나', text: '알아.', ifItem: 'choco' }
                        ]
                    },
                    {
                        image: 'window',
                        title: '창가',
                        desc: '머그컵 두 개, 김이 하나로 섞임. 캄캄한 도시에 남은 촛불이 하나씩 꺼지고, 끝에 유리에 서리가 번짐',
                        lines: [
                            { who: '그', text: '사실… 하루 종일 무서웠어.' },
                            { who: '그', text: '너 오는 동안 계속. 괜찮은 척하는 거 되게 힘들더라.' },
                            { who: '나', text: '알아. 쓰다 지운 거, 다 보였어.' },
                            { who: '지문', text: '(그가 웃다가, 목소리가 갈라진다)' },
                            { who: '나', text: '무서워.', dark: true },
                            { who: '그', text: '나도.' },
                            { who: '나', text: '…그래도 여기 와서 다행이야.', last: true }
                        ]
                    }
                ],
                quote: ['무서웠다.', '그래도 우리는 같은 쪽을 보고 있었다.']
            },

            2: {
                num: '②',
                name: '내일 봐',
                tone: 'quiet',
                cuts: [
                    {
                        black: true,
                        title: '도착',
                        desc: '검은 화면. 소리와 자막만',
                        lines: [
                            { who: '그', text: '늦었네? 지각.' },
                            { who: '나', text: '길 막혔어.' }
                        ]
                    },
                    {
                        image: 'ramen',
                        title: '라면',
                        desc: '다 불은 라면 두 그릇과 물잔 두 개. 물잔 하나만 잔물결이 떨림',
                        lines: [
                            { who: '그', text: '다 불었네.' },
                            { who: '나', text: '불은 게 맛있어.' },
                            { who: '지문', text: '식탁 끝에 핫팩 하나.', ifItem: 'hotpack' },
                            { who: '지문', text: '라면 옆에 초콜릿 하나.', ifItem: 'choco' },
                            { who: '그', text: '내일 브런치 먹고, 주말엔 바다 가자.', ifBrunch: true },
                            { who: '그', text: '내일은 늦잠 자고, 주말엔 바다 가자.', ifBrunch: false },
                            { who: '나', text: '다음 달엔 그 전시도.' },
                            { who: '그', text: '예약해 놨어.' },
                            { who: '생각', text: '그는 폰을 보지 않았다.' },
                            { who: '생각', text: '떨고 있다.', trem: true },
                            { who: '생각', text: '모른 척하자. 오늘은.' }
                        ]
                    },
                    {
                        image: 'phones',
                        title: '폰 두 개',
                        desc: '촛불을 끈 상 양 끝에서 따로 빛나는 폰 두 개',
                        lines: [
                            { who: '지문', text: '나에게 쓰다 만 글.' },
                            { who: '📱 그 · 21:40 작성 중', draft: 'he', text: '사실 무서워. 너 오는 동안 계속. 근데 너 앞에선 말 못 할 것 같아.' },
                            { who: '생각', text: '말하면, 정말 끝인 것 같아서.' },
                            { who: '📱 나 · 작성 중', draft: 'me', text: '나도' },
                            { who: '나', text: '(작게) 잘 자. 내일 봐.' }
                        ]
                    }
                ],
                quote: ['우리는 끝까지 내일을 이야기했다.', '끝내 하지 못한 말은, 각자의 폰 안에 남았다.']
            },

            3: {
                num: '③',
                name: '닿지 않는 길',
                tone: 'cold',
                cuts: [
                    {
                        keepGame: true,
                        title: '멈춘 차',
                        desc: '달리던 그 차 안 그대로. 전화가 옴',
                        lines: [
                            { who: '그', text: '어디야.' },
                            { who: '나', text: '너한테 가는 길. 차가 멈췄어.' },
                            { who: '그', text: '지도 보니까 2.4킬로네.' },
                            { who: '그', text: '걸어갈게.' },
                            { who: '나', text: '오지 마. 제발.' },
                            { who: '그', text: '이미 나왔어.' }
                        ]
                    },
                    {
                        title: '다가오는 점',
                        desc: '차 안이 식고 유리가 언다. 폰 지도에서 그의 점이 다가옴',
                        mapSteps: ['2.4km', '2.1km', '1.8km'],
                        lines: [
                            { who: '그', text: '생각보다 할 만해.' },
                            { who: '나', text: '거짓말.' },
                            { who: '그', text: '…응. 거짓말.' },
                            { who: '나', text: '미안해. 내가 거기 가자고만 안 했으면.', ifHonestMin: 1 },
                            { who: '그', text: '그런 말 하지 마.', ifHonestMin: 1 },
                            { who: '나', text: '차 안에 있지. 거기 그대로 있지.', ifHonestMax: 0 },
                            { who: '그', text: '너 보러 가야지. 약속했잖아.', ifHonestMax: 0 },
                            { who: '나', text: '…거기 가자고 하지 말걸.', ifHonestMax: 0 },
                            { who: '그', text: '난 네가 불러 줘서 좋았어.' },
                            { who: '그', text: '집에 혼자 있었으면, 더 무서웠어.' }
                        ]
                    },
                    {
                        title: '멈춘 점',
                        desc: '그의 점이 멈춤. 차 문을 눌러도 안 열림. 바람이 잠깐 멎고 하늘이 보였다가, 유리가 다 얼어붙음',
                        mapFixed: '1.2km',
                        showCallTimer: true,
                        lines: [
                            { who: '그', text: '다리가… 조금만 앉았다 갈게.' },
                            { who: '나', text: '움직이지 마. 내가 갈게.' },
                            { who: '생각', text: '문이 열리지 않는다.', door: true },
                            { who: '그', text: '지금 하늘 봐. 같은 눈 보고 있는 거지?', calm: 1 },
                            { who: '나', text: '응. 보여. 그러니까 말 계속해.' },
                            { who: '그', text: '응… 조금만 쉬고.', calm: 0 },
                            { who: '생각', text: '주머니 속 핫팩이 아직 따뜻하다. 그에게 주려고 산 건데.', ifItem: 'hotpack' },
                            { who: '생각', text: '조수석 위에 초콜릿. 그에게 주려고 산 건데.', ifItem: 'choco' },
                            { who: '나', text: '듣고 있어?' },
                            { who: '지문', text: '(바람 소리)', hold: 7 },
                            { who: '나', text: '…나 여기 있어.' }
                        ]
                    }
                ],
                // 전화가 끊긴 뒤: '어제'의 두 마디가 자리를 바꿔 돌아옴. 점은 그대로 1.2km, 내 답은 끝내 '읽음'이 안 됨
                last: { he: '다 왔어', me: '문 열어 놨어', stat: '1.2km · 위치 멈춤' },
                quote: ['그는 끝까지 나에게 오고 있었다.', '1.2킬로미터. 우리 사이에 남은 마지막 거리.']
            },

            4: {
                num: '④',
                arrive: { me: '다 왔어', he: '다행이다' }, // 본가 앞 차 안에서. 어제와 같은 단추, 다른 대답
                name: '식탁의 불빛',
                tone: 'amber',
                cuts: [
                    {
                        black: true,
                        title: '도착',
                        desc: '검은 화면. 소리와 자막만',
                        lines: [
                            { who: '엄마', text: '왔어?' }
                        ]
                    },
                    {
                        image: 'table',
                        title: '식탁',
                        desc: '내 자리에서 본 식탁. 끓는 찌개, 밥 세 그릇. 폰을 보고 오면 내 밥에 계란말이가 하나 더 놓여 있음',
                        lines: [
                            { who: '아빠', text: '밥 먹자.' },
                            { who: '엄마', text: '많이 먹어.' },
                            { who: '엄마', text: '아까 전화로 그런 말 하니까 엄마 놀랐잖아.', ifMomLove: true },
                            { who: '아빠', text: '귤은 뭐 하러 사 왔어. 집에 많은데.', look: 'dad', ifItem: 'tangerine' },
                            { who: '지문', text: '(그래도 하나 까서 내 앞에 둔다)', ifItem: 'tangerine' },
                            { who: '📱 ♥', text: '사진', pic: 'img/lastride-ramen.jpg' }, // 엔딩 ②의 라면 두 그릇을 찍은 게임 화면
                            { who: '📱 ♥', text: '네 것도 끓였어. 계란 두 개.' },
                            { who: '📱 ♥', text: '나도 창가에 초 켜 놨어', window: true },
                            { who: '📱 ♥', text: '나 괜찮아' },
                            { who: '📱 ♥', text: '사랑해' },
                            { who: '📱 나', text: '나도' }
                        ]
                    }
                ],
                quote: ['가장 오래 나를 기다려 준 곳으로 갔다.']
            }
        },

        doorLabel: '차 문을 연다',

        /* 재회: 어제는 바로 열리던 문. 얼어서 안팎에서 같이 엶 */
        reunion: { open: '문을 연다', frozen: '얼었다.', he: '안 열려? 잠깐만. 내가 밀게.', both: '같이 연다', count: '하나, 둘…' },

        /* 남은 시간만큼만 함께 할 일을 고름(하나에 12분). end: 1 = 엔딩 ①에서만, 2 = ②에서만 · mom: 앞에서 엄마를 어떻게 했는지 */
        together: {
            each: 12,
            left: '자정까지 {n}분.',
            items: [
                { id: 'mit', label: '장갑 말려 주기', lines: [
                    { who: '나', text: '우리 이거, 한 짝씩 바꿔 끼자.' },
                    { who: '그', text: '드디어?', swap: true },
                    { who: '나', text: '아끼느라 그랬지.' },
                    { who: '그', text: '아낄 게 따로 있지.', end: 1 },
                    { who: '그', text: '내일부턴 아끼지 말자.', end: 2 }
                ] },
                { id: 'ramen', label: '라면 끓이기', label2: '라면 먹기', lines: [
                    { who: '그', text: '물을 세 번 끓였어. 너 올 때까지.', end: 1 },
                    { who: '나', text: '계란은?', end: 1 },
                    { who: '그', text: '두 개.', end: 1 },
                    { who: '나', text: '…따뜻하다.', end: 1 },
                    { who: '그', text: '맛없으면 남겨.', end: 2 },
                    { who: '나', text: '다 먹을 거야.', end: 2 },
                    { who: '그', text: '내일은 네가 끓여.', end: 2 },
                    { who: '나', text: '응. 계란 두 개.', end: 2 }
                ] },
                { id: 'call', label: '엄마에게 전화하기', lines: [
                    { who: '엄마', text: '…딸?', mom: 'ignore' },
                    { who: '나', text: '엄마. 아까 전화 못 받아서 미안.', mom: 'ignore' },
                    { who: '엄마', text: '괜찮아. 지금 했잖아.', mom: 'ignore' },
                    { who: '나', text: '나중에 전화한다고 했잖아.', mom: 'text' },
                    { who: '엄마', text: '…정말 했네.', mom: 'text' },
                    { who: '엄마', text: '또 했어? 무슨 일 있어?', mom: 'call' },
                    { who: '나', text: '아니. 그냥 한 번 더.', mom: 'call' },
                    { who: '엄마', text: '혼자 있는 거 아니지?' },
                    { who: '나', text: '응. 같이 있어.' },
                    { who: '엄마', text: '…그럼 됐다.' },
                    { who: '나', text: '엄마, 사랑해.' },
                    { who: '엄마', text: '알아. 엄마도. 따뜻하게 하고 있어.' }
                ] },
                { id: 'still', label: '아무것도 안 하고 같이 있기', lines: [
                    { who: '나', text: '그냥 이러고 있자.' },
                    { hold: 8 },
                    { who: '그', text: '…좋다.' }
                ] }
            ]
        },
        breath: '꾹 눌러 입김 불기',
        unsent: { fail: '보내지 못했어요', thought: '팔 닿는 곳에 있는데.' },
        next: '화면을 누르면 이어져요',
        closing: '오늘 퇴근길엔, 보고 싶은 사람에게 연락 한 통 해 보세요.'
    };

    /* 💬 판마다 조금씩 다른 대화 5벌 (12/22 사용자). 1번 = 위에 적힌 원래 글.
       선택지·그 답장·"뉴스 봤지"·정전 뒤 두 줄·"근데 우리 내일 뭐 할까"·재난문자·엄마 통화·갈림길 답장·셔터·엔딩은 늘 같음.
       엔딩과 이어지는 것(라면·계란 두 개·목도리·쓰다 지운 문자)은 다섯 벌 모두에 남겨 둠.
       old 어제 대화(♥) · mom 엄마 예전 대화 · team 3팀 · news 뉴스 2·3번째 줄 · kim 단톡 · bf 그의 첫 문자와 내 답 · city 라디오·문자·라디오·문자 · out 라디오·문자 셋 · cross 갈림길 라디오
       bridge 다리 라디오 · home·shelter·parents 다리에서 온 문자 · last 마지막 길 문자(길마다) · sorry 엄마를 그냥 뒀을 때 · bump 부딪혔을 때 속마음 다섯 */
    const LR_SCRIPT = window.LR_SCRIPT;
    LR_SCRIPT.talks = [null,
        {
            old: ['내일 눈 온대. 장갑 챙겨', '챙겼어 ㅎㅎ 너도 목도리 해', '내일 저녁은 라면 어때?', '완전 좋아. 계란은 두 개'],
            mom: ['반찬 조금 부쳤다. 내일 도착할 거야^^', '잘 먹을게 엄마!', '이번 주말엔 얼굴 좀 보자', '미안, 이번 주는 일이 많아. 다음에 갈게'],
            team: ['회의록 공유드립니다', '고생했어요. 들어가세요', '넵 내일 뵙겠습니다'],
            news: ['"대피보다는 실내에 머무르시는 것이 최선이라고 전문가들은 말합니다."', '"혼자 계신 분은 가까운 이웃에게 연락해 주시기 바랍니다."'],
            kim: ['내일 9시 회의 그대로 합니다', '오늘은 여기까지 해요.', '같이 일해서 좋았어요.', '저도요, 부장님.'],
            bf: ['끝났어?', '응 지금 나가'],
            city: ['…퇴근 차량이 한꺼번에 몰리면서 도심 전 구간이 정체를 빚고…', '나 방금 들어왔어', '…모든 학교와 직장은 오후 6시부로 문을 닫고…', '천천히 와도 돼. 나 계속 여기 있어'],
            out: ['…외곽 도로에 버려진 차량이 많습니다. 운전 중인 분들은 서행하시고…', '라면 뭐 먹을래. 매운 거 있어', '아 계란 두 개 남았다', '딱 맞네 ㅎㅎ'],
            cross: '…시청 지하 대피소가 문을 열었습니다. 자리가 많지 않으니 서둘러 주시고…',
            bridge: '…한강이 얼고 있다는 목격담이 이어지고… 이 방송이 언제까지 나갈지 저희도…',
            home: '아무것도 아니야. 조심히 와', shelter: ['거기 줄이 길 건너까지래', '난 금방이야. 천천히 와'], parents: ['어머니 아버지께 인사 전해 줘', '다음엔 나도 데려가'],
            last: { home: ['창밖 봐. 눈밖에 없어', '이런 건 처음 봐', '창가에 초 켜 뒀어. 그거 보고 와'], shelter: ['사실은 시동이 안 걸려. 한참 됐어', '너는 괜찮아?'], parents: ['거기도 눈 와?', '집에 들어가면 문자 하나만 해 줘'] },
            sorry: ['운전 중인가 보다. 답 안 해도 돼', '사랑한다 우리 딸'],
            bump: ['놀라지 마. 괜찮아.', '손에 힘이 안 들어간다.', '숨 쉬자. 천천히.', '조금 늦어도 기다려 줄 거야.', '…더 늦으면 안 되는데.']
        },
        {
            old: ['목도리 두고 갔더라', '아 맞다. 내일 하고 가야지', '내일 오면 라면 끓여 줄게', '계란 두 개 넣어 줘'],
            mom: ['귤 한 상자 샀는데 너무 많다^^', '맛있겠다 ㅎㅎ', '가지러 올래? 주말에', '이번 주는 못 갈 것 같아. 다음에 꼭'],
            team: ['내일 자료 올려 두었습니다', '네 잘 봤어요', '저도 확인했습니다. 내일 뵐게요'],
            news: ['"이런 속도의 기온 하강은 관측 이래 처음이라고 합니다."', '"오늘 밤은 소중한 분들과 함께 보내시기 바랍니다."'],
            kim: ['내일은 9시까지 꼭 와 주세요', '다들 얼른 집에 가요.', '여러분 덕분에 버텼어요.', '저희가 더 감사했어요.'],
            bf: ['아직 회사야?', '이제 막 나왔어'],
            city: ['…버스와 지하철이 곧 멈출 예정입니다. 귀가를 서둘러 주시고…', '나 도착. 집 따뜻해', '…정부 발표에 따라 도심 상점들도 문을 닫고 있습니다…', '차 많지. 급하게 오지 마'],
            out: ['…눈보라로 앞이 보이지 않는 구간이 있습니다. 앞차와 거리를…', '냄비 꺼내 놨어', '라면은 너 오면 끓일게', '불면 맛없잖아'],
            cross: '…시청 지하 대피소로 시민들이 모이고 있습니다. 곧 자리가 찰 것으로 보여…',
            bridge: '…강 건너 전기가 불안정하다는 소식이… 듣고 계신다면 가족에게 전화 한 통…',
            home: '아 아니야. 길 미끄러우니까 천천히', shelter: ['시청 쪽 사람 많다는데 괜찮을까', '나 잘 가고 있어. 앞만 보고 와'], parents: ['부모님 좋아하시겠다', '나 대신 인사드려 줘'],
            last: { home: ['지금 눈 되게 크게 온다', '너도 보고 있지', '창가에 초 하나 켰어. 깜깜하니까 금방 찾을 거야'], shelter: ['잘 가고 있다는 거 거짓말이야. 차가 눈에 묻혔어', '어디쯤이야?'], parents: ['밖에 눈 봐 봐', '잘 도착했는지만 알려 줘'] },
            sorry: ['바쁘지? 일 봐', '엄마는 괜찮아. 사랑해'],
            bump: ['다친 데 없어. 가자.', '심장이 너무 빨리 뛴다.', '앞만 보자. 앞만.', '서두르지 말자.', '…그래도 빨리 가고 싶다.']
        },
        {
            old: ['내일 진짜 춥다는데', '목도리 하고 갈게 걱정 마', '끝나고 뭐 먹고 싶어?', '라면. 계란 두 개 넣은 거'],
            mom: ['꿈에 네가 나왔어. 잘 지내지?^^', '응 잘 지내지 ㅎㅎ', '시간 되면 집에 한번 와', '응 이번 주만 지나고. 다음에 갈게'],
            team: ['거래처 답장 왔습니다', '좋네요. 내일 얘기합시다', '넵 내일 뵙겠습니다'],
            news: ['"영향권 밖으로 벗어날 방법은 현재로서는 확인되지 않았습니다."', '"곁에 있는 분의 손을 잡아 주시기 바랍니다."'],
            kim: ['내일 9시 전까지 보고서 부탁해요', '보고서는 됐어요. 집에 가요.', '모두 고마웠습니다.', '부장님도 조심히 가세요.'],
            bf: ['언제 와?', '지금 출발해'],
            city: ['…주요 교차로마다 차들이 뒤엉켜 있습니다. 양보 운전 부탁드리며…', '난 벌써 집이야', '…오후 6시, 마지막 열차가 서울역을 떠났습니다…', '길 난리지. 늦어도 되니까 조심히만 와'],
            out: ['…차에서 내려 걷는 분들이 보입니다. 운전자께서는 주위를 잘 살펴…', '배고프지', '라면 물부터 올릴까', '아니다. 너 오면 같이 하자'],
            cross: '…시청 지하에 대피소가 마련됐습니다. 다만 들어갈 수 있는 인원이 정해져 있어…',
            bridge: '…강 위로 하얀 벽 같은 것이 보인다는 제보가… 부디 따뜻한 곳에 계시기를…',
            home: '아니다 와서 말할게', shelter: ['거기 못 들어간 사람도 있대', '거의 다 왔어. 먼저 가서 자리 맡아 놓을게'], parents: ['잘 생각했어. 안부 전해 줘', '나 아직 너희 집 한 번도 못 가 봤네'],
            last: { home: ['깜깜하니까 눈이 더 잘 보여', '하나도 안 시끄러워. 신기해', '창가에 초 켤게. 네가 찾아와야 하니까'], shelter: ['사실 나 여기서 더 못 가. 차가 안 움직여', '넌 어디야?'], parents: ['눈 진짜 많이 온다', '문 앞까지 가면 말해 줘'] },
            sorry: ['나중에 통화하자. 급한 거 아니야', '사랑해. 밥 챙겨 먹고'],
            bump: ['괜찮아. 별거 아니야.', '무릎이 떨린다.', '정신 차리자.', '늦는다고 뭐라 안 할 사람이야.', '…그래도, 조금만 빨리.']
        },
        {
            old: ['자기 전에 창문 닫았는지 봐', '닫았어 ㅎㅎ 너도 내일 목도리 해', '내일 같이 라면 먹자', '그래. 계란 두 개다'],
            mom: ['네 방 보일러 틀어 놨다. 그냥^^', '왜 ㅎㅎ 아무도 없는데', '올까 봐. 주말에 안 오니?', '이번엔 어려울 것 같아. 다음에 갈게'],
            team: ['내일 일정표 다시 올립니다', '좋아요. 다들 수고했어요', '수고하셨습니다. 내일 뵙겠습니다'],
            news: ['"기상청은 추가 예보를 내지 않겠다고 밝혔습니다."', '"보고 싶은 분이 있다면, 지금 연락하시기 바랍니다."'],
            kim: ['내일 9시 출근, 평소대로입니다', '…아니에요. 어서들 가요.', '좋은 팀이었어요.', '네, 정말요.'],
            bf: ['오늘 몇 시에 와?', '나 지금 나가'],
            city: ['…신호등이 꺼진 교차로가 늘고 있습니다. 천천히 지나 주시고…', '나 집 왔어. 불 다 켜 놨어', '…6시를 끝으로 정규 방송을 마칩니다. 이후에는 재난 방송으로…', '오래 걸려도 괜찮아. 안 자고 있을게'],
            out: ['…멈춘 차들 사이로 눈이 쌓이고 있습니다. 비상등이 보이면 속도를…', '라면 물 올렸다가 다시 껐어', '너무 일찍 올렸나 봐', '너 오면 다시 올릴게 ㅎㅎ'],
            cross: '…시청 지하 대피소에서 시민을 받고 있습니다. 정원이 차면 문을 닫을 수밖에 없어…',
            bridge: '…다리 위 가로등이 하나씩 꺼지고 있다는… 지금 다리를 건너는 분이 계시다면…',
            home: '그냥 불러 봤어. 조심히 와', shelter: ['대피소 앞에 사람들이 계속 온대', '나 다 와 가. 걱정 말고 와'], parents: ['가서 많이 안아 드려', '나중에 나도 정식으로 인사드릴게'],
            last: { home: ['창문에 눈이 쌓였어', '손으로 닦으니까 또 쌓인다', '창가에 앉아 있을게. 초 켜 놓고'], shelter: ['아까부터 바퀴가 헛돌아. 걱정할까 봐 말 못 했어', '너는 어때?'], parents: ['네 쪽 하늘도 하얘?', '들어가면 꼭 말해 줘'] },
            sorry: ['엄마가 그냥 해 봤어', '사랑해 딸. 조심히 다녀'],
            bump: ['가자. 멈추지 말고.', '숨이 하얗게 나온다.', '꽉 잡자.', '천천히 와도 된다고 했다.', '…내가 안 괜찮아.']
        }];
    /* n번째 벌(0~4)의 글을 대본 자리에 끼움. 자리·때는 그대로, 글만 바뀜 */
    LR_SCRIPT.deal = n => {
        const L = LR_SCRIPT, st = L.stages, P = L.prologue, W = [L.oldChat['♥'], L.oldChat['엄마'], L.oldChat[P.chatTitle]], B = st[3].routeEvents, E = st[4].routeEvents, ev = (list, ...i) => i.map(k => [list[k], 'text']), old = w => w.map(row => [row, 3]);
        const spot = { old: old(W[0]), mom: old(W[1]), team: old(W[2]), news: [[P.news, 1], [P.news, 2]], kim: ev(P.chatEvents, 0, 3, 4, 5), bf: [[P.bfMsg, 'text'], [P, 'meAuto']], city: ev(st[1].events, 0, 1, 2, 4), out: ev(st[2].events, 0, 1, 2, 3), cross: [[L.crossroad, 'radio']], bridge: ev(st[3].radioEvents, 0),
            home: ev(B.home, 2), shelter: ev(B.shelter, 0, 1), parents: ev(B.parents, 0, 1), lastHome: ev(E.home, 0, 1, 2), lastShelter: ev(E.shelter, 0, 1), lastParents: ev(E.parents, 0, 1), sorry: ev(st[2].choice.ignoreFollowUp, 0, 1), bump: L.crashThoughts.map((_, i) => [L.crashThoughts, i]) };
        if (!L.first) { L.first = {}; for (const k in spot) L.first[k] = spot[k].map(([o, i]) => o[i]); }
        const t = L.talks[n], set = t ? { ...t, lastHome: t.last.home, lastShelter: t.last.shelter, lastParents: t.last.parents } : L.first;
        for (const k in spot) { const list = [].concat(set[k]); if (list.length !== spot[k].length) throw Error('대화 ' + (n + 1) + '벌 ' + k + ' 줄 수'); spot[k].forEach(([o, i], q) => { o[i] = list[q]; }); }
    };
})();
