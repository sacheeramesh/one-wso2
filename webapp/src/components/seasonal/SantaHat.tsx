// Copyright (c) 2026 WSO2 LLC. (https://www.wso2.com).
//
// WSO2 LLC. licenses this file to you under the Apache License,
// Version 2.0 (the "License"); you may not use this file except
// in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing,
// software distributed under the License is distributed on an
// "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
// KIND, either express or implied.  See the License for the
// specific language governing permissions and limitations
// under the License.

import type { JSX, SVGProps } from "react";

/** Passed through to the svg, so `Box component={SantaHat} sx={…}` can size and place it. */
type SantaHatProps = SVGProps<SVGSVGElement>;

/**
 * A Santa hat whose tip flops over to the right and ends in a pom-pom.
 *
 * Fixed colours rather than the theme's: a Santa hat is red and white in every
 * theme. The fur and pom-pom carry a thin grey outline so they still read on the
 * light theme's white top bar.
 */
export default function SantaHat(props: SantaHatProps): JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 40 32"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path
        d="M5 23 C7 13 13 5 22 4 C28 3.5 33 7 35 13 L32.6 14.4 C31 10.4 27.4 8.6 24.4 9.6 C26.4 14 28.2 19 29 23 Z"
        fill="#d62a2a"
        stroke="#a51d1d"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      {/* A darker fold where the tip turns over. */}
      <path d="M22 4 C27 4.6 30.4 7.4 32 11 C29 8.4 25.6 7.6 22.6 8.4 Z" fill="#b52222" />
      <rect x="2.5" y="21" width="29" height="7.5" rx="3.75" fill="#fbfbfb" stroke="#c9c9c9" strokeWidth="0.8" />
      <circle cx="34.4" cy="16" r="3.8" fill="#fbfbfb" stroke="#c9c9c9" strokeWidth="0.8" />
    </svg>
  );
}
