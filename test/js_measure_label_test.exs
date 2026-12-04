defmodule Etcher.JsMeasureLabelTest do
  @moduledoc """
  Runs `test/js/measure_label_test.js`.
  """
  use ExUnit.Case, async: true

  @script Path.expand("js/measure_label_test.js", __DIR__)

  test "a measurement value can sit off its line and turn with it" do
    case System.find_executable("node") do
      nil ->
        IO.puts("\n[skip] node not found — skipping etcher.js measurement value checks")
        assert true

      node ->
        {output, status} = System.cmd(node, [@script], stderr_to_stdout: true)
        assert status == 0, "measurement value checks failed:\n\n#{output}"
    end
  end
end
