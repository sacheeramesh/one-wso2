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

import { describe, expect, it } from "vitest";
import { fileSize } from "./onboardingEmail";

describe("fileSize", () => {
  it("shows small files in bytes", () => {
    expect(fileSize(0)).toBe("0 B");
    expect(fileSize(979)).toBe("979 B");
  });

  it("shows larger files in KB or MB, to one decimal place", () => {
    expect(fileSize(1637)).toBe("1.6 KB");
    expect(fileSize(1024)).toBe("1 KB");
    expect(fileSize(2.5 * 1024 * 1024)).toBe("2.5 MB");
  });
});
