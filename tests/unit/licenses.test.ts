import { describe, expect, it } from 'vitest';
import { paragraphs, parseLicenses } from '../../src/lib/ui/licenses';

const RULE = '-'.repeat(72);

describe('licences file', () => {
  it('reads each component, its version, licence and text', () => {
    const file = [
      'Xakolimpo: third-party licences',
      '',
      'Intro.',
      '',
      RULE,
      'chess.js 1.4.0 (BSD-2-Clause): Move generation and rules',
      RULE,
      '',
      'Copyright (c) Jeff Hlywa',
      '',
      'Redistribution and use…',
      '',
      RULE,
      '@fontsource/nunito 5.3.1 (OFL-1.1): Nunito, the interface font',
      RULE,
      '',
      'SIL OPEN FONT LICENSE',
      '',
    ].join('\n');
    expect(parseLicenses(file)).toEqual([
      {
        name: 'chess.js',
        version: '1.4.0',
        license: 'BSD-2-Clause',
        text: 'Copyright (c) Jeff Hlywa\n\nRedistribution and use…',
      },
      { name: '@fontsource/nunito', version: '5.3.1', license: 'OFL-1.1', text: 'SIL OPEN FONT LICENSE' },
    ]);
  });

  it('gives nothing for a file without components', () => {
    expect(parseLicenses('')).toEqual([]);
    expect(parseLicenses('<!doctype html>')).toEqual([]);
  });
});

describe('licence paragraphs', () => {
  it('joins hard-wrapped lines but keeps list items and headings on their own line', () => {
    const text = [
      'Copyright (c) 2025, Someone',
      'All rights reserved.',
      '',
      'Redistribution and use in source and binary forms, with or without',
      'modification, are permitted provided that:',
      '',
      '1. Redistributions of source code must retain the above',
      '   copyright notice.',
      '2. Redistributions in binary form must reproduce',
      '   the notice.',
      '',
      '                       TERMS AND CONDITIONS',
      '  0. Definitions.',
    ].join('\n');
    expect(paragraphs(text)).toEqual([
      'Copyright (c) 2025, Someone All rights reserved.',
      'Redistribution and use in source and binary forms, with or without modification, are permitted provided that:',
      '1. Redistributions of source code must retain the above copyright notice.\n2. Redistributions in binary form must reproduce the notice.',
      'TERMS AND CONDITIONS\n0. Definitions.',
    ]);
  });
});

describe('licence disclaimers', () => {
  it('flow upper-case paragraphs instead of keeping their hard breaks', () => {
    expect(
      paragraphs(
        'THIS SOFTWARE IS PROVIDED "AS IS"\nAND ANY EXPRESS OR IMPLIED WARRANTIES,\nARE DISCLAIMED.',
      ),
    ).toEqual(['THIS SOFTWARE IS PROVIDED "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, ARE DISCLAIMED.']);
  });
});
