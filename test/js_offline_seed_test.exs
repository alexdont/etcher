defmodule Etcher.JsOfflineSeedTest do
  @moduledoc """
  Runs `test/js/offline_seed_test.js`: `Etcher.offline.seed/2` stores a downloaded
  drawing for offline use, never over changes not sent yet.
  Skipped when node isn't on PATH.
  """
  use ExUnit.Case, async: true

  @script Path.expand("js/offline_seed_test.js", __DIR__)

  test "a downloaded drawing is seeded, never over unsent changes" do
    case System.find_executable("node") do
      nil ->
        IO.puts("\n[skip] node not found — skipping etcher.js offline seed checks")
        assert true

      node ->
        {output, status} = System.cmd(node, [@script], stderr_to_stdout: true)
        assert status == 0, "offline seed checks failed:\n\n#{output}"
    end
  end
end
