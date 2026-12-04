defmodule Etcher.JsPenLineTest do
  @moduledoc """
  Runs `test/js/pen_line_test.js`.
  """
  use ExUnit.Case, async: true

  @script Path.expand("js/pen_line_test.js", __DIR__)

  test "the line tool draws like a pen" do
    case System.find_executable("node") do
      nil ->
        IO.puts("\n[skip] node not found — skipping etcher.js pen line checks")
        assert true

      node ->
        {output, status} = System.cmd(node, [@script], stderr_to_stdout: true)
        assert status == 0, "pen line checks failed:\n\n#{output}"
    end
  end
end
