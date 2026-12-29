import test from 'node:test';
import assert from 'node:assert/strict';
import { HALL_SEASON_FINAL_TABLES } from './hallManagerHistory.js';
import {
  firstWord,
  heritageCharacterName,
  heritageTeamNameFitCandidates,
  isMsfgTeamName,
  lastWordTeamName,
  standingsMobileTeamName,
  threeLetterTeamName,
  villainVictoryLine,
  matchupVillainVictoryLine,
  heroDefeatLine,
  matchupHeroDefeatLine,
  mottyLine,
  matchupMottyLine,
  douchebagSneakLine,
  matchupDouchebagSneakLine,
  COUPLE_OF_VILLAINS_LINE,
} from './teamNameUtils.js';

test('firstWord — multi-word names collapse to leading token', () => {
  assert.equal(firstWord('Crouch End Oashisu'), 'Crouch');
  assert.equal(firstWord('Hanson of York AFC'), 'Hanson');
  assert.equal(firstWord('Toronto Wiggum'), 'Toronto');
});

test('firstWord — single-word names pass through unchanged', () => {
  assert.equal(firstWord('Brampton'), 'Brampton');
  assert.equal(firstWord('Hackney'), 'Hackney');
});

test('firstWord — null/empty/whitespace inputs return empty string', () => {
  assert.equal(firstWord(null), '');
  assert.equal(firstWord(undefined), '');
  assert.equal(firstWord(''), '');
  assert.equal(firstWord('   '), '');
});

test('firstWord — leading whitespace is trimmed before splitting', () => {
  assert.equal(firstWord('  Toronto Wiggum'), 'Toronto');
  assert.equal(firstWord('\tHanson of York AFC'), 'Hanson');
});

test('firstWord — non-string inputs are coerced via String()', () => {
  assert.equal(firstWord(42), '42');
});

test('firstWord — 2026-27 squads use curated mobile labels', () => {
  assert.equal(firstWord('Atlético Bilbo'), 'Atleti Bilbo');
  assert.equal(firstWord('Toronto Gimli'), 'To. Gimli');
  assert.equal(firstWord('Suffolk Sméagol'), 'Sméagol');
  assert.equal(firstWord('Rokesly Regorasu'), 'Regorasu');
  assert.equal(firstWord('Hackney Rohirrim'), 'Rohirrim');
  assert.equal(firstWord('Mordor S.F.G'), 'MSFG');
  assert.equal(firstWord('Mordor SFG'), 'MSFG');
  assert.equal(firstWord('Seoul Shire'), 'Seoul Shire');
  assert.equal(firstWord('Brampton Balrogs'), 'Balrogs');
});

test('firstWord — curated labels match on trimmed input', () => {
  assert.equal(firstWord('  Toronto Gimli  '), 'To. Gimli');
});

test('isMsfgTeamName — long form, Mr. MSFG, and MSFG', () => {
  assert.equal(isMsfgTeamName('Mr Mordorlicious School for Girls'), true);
  assert.equal(isMsfgTeamName('Mr. MSFG'), true);
  assert.equal(isMsfgTeamName('MSFG'), true);
  assert.equal(isMsfgTeamName('msfg'), true);
  assert.equal(isMsfgTeamName('Mordor S.F.G'), true);
  assert.equal(isMsfgTeamName('Hackney Rohirrim'), false);
  assert.equal(isMsfgTeamName(''), false);
  assert.equal(isMsfgTeamName(null), false);
});

test('lastWordTeamName — last word of the club name, MSFG reads Mordor', () => {
  assert.equal(lastWordTeamName('Toronto Gimli'), 'Gimli');
  assert.equal(lastWordTeamName('Atlético Bilbo'), 'Bilbo');
  assert.equal(lastWordTeamName('Hackney Rohirrim'), 'Rohirrim');
  assert.equal(lastWordTeamName('Suffolk Sméagol'), 'Sméagol');
  assert.equal(lastWordTeamName('Rokesly Regorasu'), 'Regorasu');
  assert.equal(lastWordTeamName('Brampton Balrogs'), 'Balrogs');
  assert.equal(lastWordTeamName('Seoul Shire'), 'Shire');
  assert.equal(lastWordTeamName('Crouch End Oashisu'), 'Oashisu');
  assert.equal(lastWordTeamName('Shire'), 'Shire');
  assert.equal(lastWordTeamName('Mordor SFG'), 'Mordor');
  assert.equal(lastWordTeamName('Mordor S.F.G'), 'Mordor');
  assert.equal(lastWordTeamName('Mr Mordorlicious School for Girls'), 'Mordor');
  assert.equal(lastWordTeamName(null), '');
  assert.equal(lastWordTeamName('  '), '');
});

test('heritageCharacterName — keeps the nickname, including multi-word characters', () => {
  assert.equal(heritageCharacterName('Dalston Benoit'), 'Benoit');
  assert.equal(heritageCharacterName('Seoul Cold Stunners'), 'Cold Stunners');
  assert.equal(heritageCharacterName('Toronto Potato Heads'), 'Potato Heads');
  assert.equal(heritageCharacterName('Hackney Meat Loaf'), 'Meat Loaf');
  assert.equal(heritageCharacterName('The Stokey Simbas'), 'Simbas');
  assert.equal(heritageCharacterName("The Limehouse Lilo's"), "Lilo's");
  assert.equal(heritageCharacterName('Crouch End Oashisu'), 'Oashisu');
  assert.equal(heritageCharacterName('Southend Cty Stratus'), 'Cty Stratus');
  assert.equal(heritageCharacterName('Toronto Gimli'), 'Gimli');
});

test('heritageCharacterName — character-first historic clubs keep the nickname', () => {
  assert.equal(heritageCharacterName('Funaki Finsbury'), 'Funaki');
  assert.equal(heritageCharacterName('Hanson of York AFC'), 'Hanson');
  assert.equal(heritageCharacterName('Garrison of York AFC'), 'Garrison');
});

test('heritageCharacterName — null/empty inputs return empty string', () => {
  assert.equal(heritageCharacterName(null), '');
  assert.equal(heritageCharacterName(''), '');
  assert.equal(heritageCharacterName('   '), '');
});

test('heritageTeamNameFitCandidates — full name, then character, then last word', () => {
  assert.deepEqual(heritageTeamNameFitCandidates('Dalston Benoit'), [
    'Dalston Benoit',
    'Benoit',
  ]);
  assert.deepEqual(heritageTeamNameFitCandidates('Seoul Cold Stunners'), [
    'Seoul Cold Stunners',
    'Cold Stunners',
    'Stunners',
  ]);
  assert.deepEqual(heritageTeamNameFitCandidates('Funaki Finsbury'), [
    'Funaki Finsbury',
    'Funaki',
  ]);
  assert.deepEqual(heritageTeamNameFitCandidates('Hanson of York AFC'), [
    'Hanson of York AFC',
    'Hanson',
  ]);
  assert.deepEqual(heritageTeamNameFitCandidates(''), []);
  assert.deepEqual(heritageTeamNameFitCandidates(null), []);
});

test('heritageCharacterName — every historic club keeps a nickname, not the place alone', () => {
  const characterFirst = new Set([
    'Funaki Finsbury',
    'Hanson of York AFC',
    'Garrison of York AFC',
  ]);
  for (const season of HALL_SEASON_FINAL_TABLES) {
    for (const row of season.rows) {
      const character = heritageCharacterName(row.team);
      assert.ok(character, `${season.season} ${row.team} should have a character label`);
      const place = String(row.team).trim().split(/\s+/)[0];
      if (!characterFirst.has(row.team)) {
        assert.notEqual(
          character,
          place,
          `${row.team} should not fall back to the place name ${place}`,
        );
      }
      assert.equal(heritageTeamNameFitCandidates(row.team)[0], row.team);
    }
  }
});

test('threeLetterTeamName — ASCII code from the last word, MSFG reads MOR', () => {
  assert.equal(threeLetterTeamName('Toronto Gimli'), 'GIM');
  assert.equal(threeLetterTeamName('Atlético Bilbo'), 'BIL');
  assert.equal(threeLetterTeamName('Hackney Rohirrim'), 'ROH');
  assert.equal(threeLetterTeamName('Rokesly Regorasu'), 'REG');
  assert.equal(threeLetterTeamName('Brampton Balrogs'), 'BAL');
  assert.equal(threeLetterTeamName('Seoul Shire'), 'SHI');
  assert.equal(threeLetterTeamName('Mordor SFG'), 'MOR');
  assert.equal(threeLetterTeamName('Mr Mordorlicious School for Girls'), 'MOR');
});

test('threeLetterTeamName — accents fold to plain ASCII', () => {
  assert.equal(threeLetterTeamName('Suffolk Sméagol'), 'SME');
  assert.equal(threeLetterTeamName('Café'), 'CAF');
});

test('threeLetterTeamName — short and empty names degrade gracefully', () => {
  assert.equal(threeLetterTeamName('FC'), 'FC');
  assert.equal(threeLetterTeamName(null), '');
  assert.equal(threeLetterTeamName('   '), '');
});

test('threeLetterTeamName — the 2026-27 league has no colliding codes', () => {
  const clubs = [
    'Atlético Bilbo',
    'Toronto Gimli',
    'Suffolk Sméagol',
    'Rokesly Regorasu',
    'Hackney Rohirrim',
    'Mordor SFG',
    'Seoul Shire',
    'Brampton Balrogs',
  ];
  const codes = clubs.map(threeLetterTeamName);
  assert.equal(new Set(codes).size, clubs.length, `collision in ${codes.join(', ')}`);
});

test('standingsMobileTeamName — full names, MSFG renders as Mordor SFG', () => {
  assert.equal(standingsMobileTeamName('Atlético Bilbo'), 'Atlético Bilbo');
  assert.equal(standingsMobileTeamName('Toronto Gimli'), 'Toronto Gimli');
  assert.equal(standingsMobileTeamName('Hackney Rohirrim'), 'Hackney Rohirrim');
  assert.equal(standingsMobileTeamName('Suffolk Sméagol'), 'Suffolk Sméagol');
  assert.equal(standingsMobileTeamName('Rokesly Regorasu'), 'Rokesly Regorasu');
  assert.equal(standingsMobileTeamName('Seoul Shire'), 'Seoul Shire');
  assert.equal(standingsMobileTeamName('Brampton Balrogs'), 'Brampton Balrogs');
  assert.equal(standingsMobileTeamName('Crouch End Oashisu'), 'Crouch End Oashisu');
  assert.equal(standingsMobileTeamName('Mr Mordorlicious School for Girls'), 'Mordor SFG');
  assert.equal(standingsMobileTeamName('Mordor S.F.G'), 'Mordor SFG');
  assert.equal(standingsMobileTeamName('Mr. MSFG'), 'Mordor SFG');
  assert.equal(standingsMobileTeamName('MSFG'), 'Mordor SFG');
  assert.equal(standingsMobileTeamName(null), '');
  assert.equal(standingsMobileTeamName('  '), '');
});

test('villainVictoryLine — curated short label, not the last word alone', () => {
  assert.equal(villainVictoryLine('Rokesly Regorasu'), 'Regorasu are villains!');
  assert.equal(villainVictoryLine('Hackney Rohirrim'), 'Rohirrim are villains!');
  assert.equal(villainVictoryLine('Toronto Gimli'), 'To. Gimli are villains!');
  assert.equal(villainVictoryLine('Atlético Bilbo'), 'Atleti Bilbo are villains!');
  assert.equal(villainVictoryLine('Seoul Shire'), 'Seoul Shire are villains!');
  assert.equal(villainVictoryLine('Mordor SFG'), 'MSFG are villains!');
  assert.equal(villainVictoryLine(null), 'Villains!');
  assert.equal(villainVictoryLine('  '), 'Villains!');
});

test('matchupVillainVictoryLine — couple of villains when both sides qualify', () => {
  assert.equal(
    matchupVillainVictoryLine({
      homeName: 'Rokesly Regorasu',
      awayName: 'Hackney Rohirrim',
      homeVillain: true,
      awayVillain: true,
    }),
    COUPLE_OF_VILLAINS_LINE,
  );
  assert.equal(
    matchupVillainVictoryLine({
      homeName: 'Rokesly Regorasu',
      awayName: 'Hackney Rohirrim',
      homeVillain: true,
      awayVillain: false,
    }),
    'Regorasu are villains!',
  );
  assert.equal(
    matchupVillainVictoryLine({
      homeName: 'Rokesly Regorasu',
      awayName: 'Hackney Rohirrim',
      homeVillain: false,
      awayVillain: true,
    }),
    'Rohirrim are villains!',
  );
  assert.equal(
    matchupVillainVictoryLine({
      homeName: 'Rokesly Regorasu',
      awayName: 'Hackney Rohirrim',
    }),
    null,
  );
});

test('heroDefeatLine — curated short label, same recipe as villain victory', () => {
  assert.equal(heroDefeatLine('Rokesly Regorasu'), 'Regorasu are heroes');
  assert.equal(heroDefeatLine('Toronto Gimli'), 'To. Gimli are heroes');
  assert.equal(heroDefeatLine('Mordor SFG'), 'MSFG are heroes');
  assert.equal(heroDefeatLine('Mordor S.F.G'), 'MSFG are heroes');
  assert.equal(heroDefeatLine(null), 'Heroes');
  assert.equal(heroDefeatLine('  '), 'Heroes');
});

test('matchupHeroDefeatLine — names the loser, never a couple', () => {
  assert.equal(
    matchupHeroDefeatLine({
      homeName: 'Rokesly Regorasu',
      awayName: 'Hackney Rohirrim',
      homeHero: true,
      awayHero: false,
    }),
    'Regorasu are heroes',
  );
  assert.equal(
    matchupHeroDefeatLine({
      homeName: 'Rokesly Regorasu',
      awayName: 'Hackney Rohirrim',
      homeHero: false,
      awayHero: true,
    }),
    'Rohirrim are heroes',
  );
  assert.equal(
    matchupHeroDefeatLine({
      homeName: 'Rokesly Regorasu',
      awayName: 'Hackney Rohirrim',
    }),
    null,
  );
});

test('mottyLine — curated short name', () => {
  assert.equal(mottyLine('Rokesly Regorasu'), 'Regorasu with a Motty!');
  assert.equal(mottyLine('Mordor SFG'), 'MSFG with a Motty!');
  assert.equal(mottyLine('Toronto Gimli'), 'To. Gimli with a Motty!');
  assert.equal(mottyLine(null), 'The Motty');
});

test('matchupMottyLine — names the side the bench saved', () => {
  assert.equal(
    matchupMottyLine({
      homeName: 'Hackney Rohirrim',
      awayName: 'Seoul Shire',
      awayMotty: true,
    }),
    'Seoul Shire with a Motty!',
  );
  assert.equal(
    matchupMottyLine({
      homeName: 'Toronto Gimli',
      awayName: 'Seoul Shire',
      homeMotty: true,
    }),
    'To. Gimli with a Motty!',
  );
  assert.equal(
    matchupMottyLine({ homeName: 'Hackney Rohirrim', awayName: 'Seoul Shire' }),
    null,
  );
});

test('douchebagSneakLine — curated short name', () => {
  assert.equal(douchebagSneakLine('Toronto Gimli'), 'To. Gimli are sneaky Douchebags!');
  assert.equal(douchebagSneakLine('Brampton Balrogs'), 'Balrogs are sneaky Douchebags!');
  assert.equal(douchebagSneakLine(null), 'Douchebag Sneak');
});

test('matchupDouchebagSneakLine — names the 5th-place winner', () => {
  assert.equal(
    matchupDouchebagSneakLine({
      homeName: 'Brampton Balrogs',
      awayName: 'Toronto Gimli',
      homeSneak: true,
    }),
    'Balrogs are sneaky Douchebags!',
  );
});
