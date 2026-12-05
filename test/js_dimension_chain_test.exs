defmodule Etcher.JsDimensionChainTest do
  @moduledoc """
  Runs `test/js/dimension_chain_test.js`.
  """
  use ExUnit.Case, async: true

  @script Path.expand("js/dimension_chain_test.js", __DIR__)

  test "a chain of dimensions is picked, pulled out and placed" do
    case System.find_executable("node") do
      nil ->
        IO.puts("\n[skip] node not found — skipping etcher.js dimension chain checks")
        assert true

      node ->
        {output, status} = System.cmd(node, [@script], stderr_to_stdout: true)
        assert status == 0, "dimension chain checks failed:\n\n#{output}"
    end
  end
end
