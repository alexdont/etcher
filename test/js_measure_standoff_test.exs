defmodule Etcher.JsMeasureStandoffTest do
  @moduledoc """
  Runs `test/js/measure_standoff_test.js`.
  """
  use ExUnit.Case, async: true

  @script Path.expand("js/measure_standoff_test.js", __DIR__)

  test "a measurement line can stand off from what it measures" do
    case System.find_executable("node") do
      nil ->
        IO.puts("\n[skip] node not found — skipping etcher.js measurement standoff checks")
        assert true

      node ->
        {output, status} = System.cmd(node, [@script], stderr_to_stdout: true)
        assert status == 0, "measurement standoff checks failed:\n\n#{output}"
    end
  end
end
