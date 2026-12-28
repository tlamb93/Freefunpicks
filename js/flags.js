/* Country names as ESPN writes them, to flags. The phone draws the flags itself, so nothing is downloaded. */
const Flags = (() => {
  'use strict';
  /* code:name|other spellings. The first name is the one shown. */
  const LIST = "AC:Ascension Island;AD:Andorra;AE:United Arab Emirates;AF:Afghanistan;AG:Antigua & Barbuda|Antigua and Barbuda;AI:Anguilla;AL:Albania;AM:Armenia;AO:Angola;AQ:Antarctica;" +
    "AR:Argentina;AS:American Samoa;AT:Austria|AUT;AU:Australia|AUS;AW:Aruba;AX:Aland Islands;AZ:Azerbaijan;BA:Bosnia & Herzegovina|Bosnia and Herzegovina|Bosnia-Herzegovina|BIH;" +
    "BB:Barbados;BD:Bangladesh;BE:Belgium|BEL;BF:Burkina Faso;BG:Bulgaria;BH:Bahrain;BI:Burundi;BJ:Benin;BL:St. Barthelemy;BM:Bermuda;BN:Brunei;BO:Bolivia;BQ:Caribbean Netherlands;" +
    "BR:Brazil|BRA;BS:Bahamas;BT:Bhutan;BV:Bouvet Island;BW:Botswana;BY:Belarus|BLR;BZ:Belize;CA:Canada|CAN;CC:Cocos (Keeling) Islands;" +
    "CD:DR Congo|Congo DR|Democratic Republic of Congo|Congo - Kinshasa;CF:Central African Republic;CG:Congo|Congo - Brazzaville;CH:Switzerland|SUI;CI:Ivory Coast|Cote d'Ivoire;" +
    "CK:Cook Islands;CL:Chile;CM:Cameroon;CN:China|CHN|China PR;CO:Colombia;CP:Clipperton Island;CQ:Sark;CR:Costa Rica;CU:Cuba;CV:Cape Verde|Cape Verde Islands|Cabo Verde;CW:Curacao;" +
    "CX:Christmas Island;CY:Cyprus;CZ:Czechia|Czech Republic|CZE;DE:Germany|GER;DG:Diego Garcia;DJ:Djibouti;DK:Denmark|DEN;DM:Dominica;DO:Dominican Republic;DZ:Algeria;" +
    "EA:Ceuta & Melilla;EC:Ecuador;EE:Estonia|EST;EG:Egypt;EH:Western Sahara;ENG:England|ENG;ER:Eritrea;ES:Spain|ESP;ET:Ethiopia;FI:Finland|FIN;FJ:Fiji;FK:Falkland Islands;" +
    "FM:Micronesia;FO:Faroe Islands;FR:France|FRA;GA:Gabon;GB:United Kingdom|GBR|Great Britain;GD:Grenada;GE:Georgia;GF:French Guiana;GG:Guernsey;GH:Ghana;GI:Gibraltar;GL:Greenland;" +
    "GM:Gambia|The Gambia;GN:Guinea;GP:Guadeloupe;GQ:Equatorial Guinea;GR:Greece;GS:South Georgia & South Sandwich Islands;GT:Guatemala;GU:Guam;GW:Guinea-Bissau;GY:Guyana;" +
    "HK:Hong Kong SAR China;HM:Heard & McDonald Islands;HN:Honduras;HR:Croatia|CRO;HT:Haiti|HAI;HU:Hungary|HUN;IC:Canary Islands;ID:Indonesia;IE:Ireland|Republic of Ireland|IRL;" +
    "IL:Israel;IM:Isle of Man;IN:India;IO:British Indian Ocean Territory;IQ:Iraq;IR:Iran;IS:Iceland;IT:Italy|ITA;JE:Jersey;JM:Jamaica|JAM;JO:Jordan;JP:Japan|JPN;KE:Kenya;KG:Kyrgyzstan;" +
    "KH:Cambodia;KI:Kiribati;KM:Comoros;KN:St. Kitts & Nevis|St Kitts and Nevis;KP:North Korea;KR:South Korea|KOR;KW:Kuwait;KY:Cayman Islands;KZ:Kazakhstan|KAZ;LA:Laos;LB:Lebanon;" +
    "LC:St. Lucia|St Lucia|Saint Lucia;LI:Liechtenstein;LK:Sri Lanka;LR:Liberia;LS:Lesotho;LT:Lithuania|LTU;LU:Luxembourg;LV:Latvia|LAT;LY:Libya;MA:Morocco;MC:Monaco;MD:Moldova;" +
    "ME:Montenegro;MF:St. Martin;MG:Madagascar;MH:Marshall Islands;MK:North Macedonia|Macedonia;ML:Mali;MM:Myanmar (Burma)|Burma;MN:Mongolia;MO:Macao SAR China;" +
    "MP:Northern Mariana Islands;MQ:Martinique;MR:Mauritania;MS:Montserrat;MT:Malta;MU:Mauritius;MV:Maldives;MW:Malawi;MX:Mexico|MEX;MY:Malaysia;MZ:Mozambique;NA:Namibia;" +
    "NC:New Caledonia;NE:Niger;NF:Norfolk Island;NG:Nigeria|NGR;NI:Nicaragua;NL:Netherlands|NED;NO:Norway|NOR;NP:Nepal;NR:Nauru;NU:Niue;NZ:New Zealand;OM:Oman;PA:Panama;PE:Peru;" +
    "PF:French Polynesia;PG:Papua New Guinea;PH:Philippines;PK:Pakistan;PL:Poland|POL;PM:St. Pierre & Miquelon;PN:Pitcairn Islands;PR:Puerto Rico;PS:Palestine|Palestinian Territories;" +
    "PT:Portugal;PW:Palau;PY:Paraguay;QA:Qatar;RE:Reunion;RO:Romania;RS:Serbia;RU:Russia|RUS;RW:Rwanda;SA:Saudi Arabia;SB:Solomon Islands;SC:Seychelles;SCO:Scotland|SCO;SD:Sudan;" +
    "SE:Sweden|SWE;SG:Singapore;SH:St. Helena;SI:Slovenia|SLO;SJ:Svalbard & Jan Mayen;SK:Slovakia|SVK;SL:Sierra Leone;SM:San Marino;SN:Senegal;SO:Somalia;SR:Suriname;SS:South Sudan;" +
    "ST:Sao Tome & Principe|Sao Tome and Principe;SV:El Salvador;SX:Sint Maarten;SY:Syria;SZ:Eswatini;TA:Tristan da Cunha;TC:Turks & Caicos Islands;TD:Chad;" +
    "TF:French Southern Territories;TG:Togo;TH:Thailand;TJ:Tajikistan;TK:Tokelau;TL:Timor-Leste;TM:Turkmenistan;TN:Tunisia;TO:Tonga;TR:Turkey|Turkiye;" +
    "TT:Trinidad & Tobago|Trinidad and Tobago;TV:Tuvalu;TW:Taiwan;TZ:Tanzania;UA:Ukraine|UKR;UG:Uganda;US:USA|US|United States;UY:Uruguay;UZ:Uzbekistan;VA:Vatican City;" +
    "VC:St. Vincent & Grenadines|St Vincent and the Grenadines;VD:Vietnam;VE:Venezuela;VG:British Virgin Islands;VI:US Virgin Islands|Virgin Islands|U.S. Virgin Islands;VU:Vanuatu;" +
    "WAL:Wales|WAL;WF:Wallis & Futuna;WS:Samoa;XK:Kosovo;YE:Yemen;YT:Mayotte;ZA:South Africa;ZM:Zambia;ZW:Zimbabwe;";
  const plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'").toLowerCase().trim();
  const code = {}, name = {};
  for (const x of LIST.split(';')) { const [c, all] = x.split(':'); if (all) { all.split('|').forEach(n => { code[plain(n)] = c; }); name[c] = all.split('|')[0]; } }
  const of = nat => code[plain(nat)] || '';
  const up = (s, from) => String.fromCodePoint(...[...s].map(ch => from + ch.charCodeAt(0)));
  /* England, Scotland and Wales have their own kind of flag character. '' when there is no flag to draw. */
  function flag(nat) {
    const c = of(nat); if (!c) return '';
    return c.length === 3 ? up('\u0000', 0x1f3f4) + up('gb' + c.toLowerCase(), 0xe0000) + up('\u007f', 0xe0000) : up(c, 0x1f1e6 - 65);
  }
  return { of, flag, name: nat => name[of(nat)] || String(nat || '') };
})();
if (typeof module !== 'undefined') module.exports = Flags;
