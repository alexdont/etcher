defmodule Etcher.JsOutlineTest do
  @moduledoc """
  Runs `test/js/outline_test.js`.
  """
  use ExUnit.Case, async: true

  @script Path.expand("js/outline_test.js", __DIR__)

  test "a hovered or selected shape is marked by a blue line along it" do
    case System.find_executable("node") do
      nil ->
        IO.puts("\n[skip] node not found — skipping etcher.js outline checks")
        assert true

      node ->
        {output, status} = System.cmd(node, [@script], stderr_to_stdout: true)
        assert status == 0, "outline checks failed:\n\n#{output}"
    end
  end
end
