defmodule Etcher.JsModeMemoryTest do
  @moduledoc """
  Runs `test/js/mode_memory_test.js`.
  """
  use ExUnit.Case, async: true

  @script Path.expand("js/mode_memory_test.js", __DIR__)

  test "layers sharing a mode_memory name open in the mode the last was left in" do
    case System.find_executable("node") do
      nil ->
        IO.puts("\n[skip] node not found — skipping etcher.js mode-memory checks")
        assert true

      node ->
        {output, status} = System.cmd(node, [@script], stderr_to_stdout: true)
        assert status == 0, "mode-memory checks failed:\n\n#{output}"
    end
  end
end
