defmodule Etcher.JsChipPopStaysOpenTest do
  @moduledoc """
  Runs `test/js/chip_pop_stays_open_test.js`.
  """
  use ExUnit.Case, async: true

  @script Path.expand("js/chip_pop_stays_open_test.js", __DIR__)

  test "a style pop-up stays open while a preference is saved" do
    case System.find_executable("node") do
      nil ->
        IO.puts("\n[skip] node not found — skipping etcher.js chip pop-up checks")
        assert true

      node ->
        {output, status} = System.cmd(node, [@script], stderr_to_stdout: true)
        assert status == 0, "chip pop-up checks failed:\n\n#{output}"
    end
  end
end
